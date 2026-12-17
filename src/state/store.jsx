import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { FEE_CONFIG } from '../config/fees.js';
import { getRestaurant, resolveLine } from '../data/restaurants.js';
import { computeBills } from '../lib/billing.js';
import { buildJoinUrl, currentPageBase, isPhoneReachable } from '../lib/joinLink.js';
import { normalizeCode } from '../lib/room.js';
import { initialState, reducer, ROOM_ACTIONS } from './reducer.js';

export { SOLO_ID } from './reducer.js';

// The store keeps this device's state. Group rooms run in one of two modes:
//  - live: the room lives on the live room server (npm run demo / npm run dev:lan); every phone that
//    scans the QR joins the same room, and updates stream to all of them.
//  - this device only: no server reachable (e.g. the standalone HTML file). Demo friends still work.

const STORAGE_KEY = 'swiggy-splitcart-firstbite-v3';

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw);
    for (const id of Object.keys(parsed.payments || {})) {
      if (parsed.payments[id].status === 'processing') parsed.payments[id].status = 'failed'; // safe default, retryable
    }
    return { ...initialState, ...parsed, flash: null, roomVersion: 0 };
  } catch {
    return initialState;
  }
}

async function api(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(data?.error || 'The live room server didn’t respond.');
  return data;
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, localDispatch] = useReducer(reducer, undefined, loadState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [server, setServer] = useState({ checked: false, available: false, lanUrls: [] });

  // Is the live room server here? (Only when the page itself is served over http/https.)
  useEffect(() => {
    if (!/^https?:$/.test(window.location.protocol)) { setServer({ checked: true, available: false, lanUrls: [] }); return; }
    let alive = true;
    api('/api/health')
      .then((d) => alive && setServer({ checked: true, available: !!d?.ok, lanUrls: d?.lanUrls || [] }))
      .catch(() => alive && setServer({ checked: true, available: false, lanUrls: [] }));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, flash: null })); } catch { /* in-memory only */ }
  }, [state]);

  const flash = useCallback((msg, tone = 'error') => localDispatch({ type: 'FLASH', msg, tone }), []);

  /** dispatch: room actions go to the live server when the room is online; everything else is local. */
  const dispatch = useCallback(async (action) => {
    const st = stateRef.current;
    if (action.type === 'CREATE_ROOM' && server.available) {
      try {
        const r = await api('/api/rooms', { restaurantId: action.restaurantId, name: action.name });
        localDispatch({ type: 'ENTER_ROOM', room: r.room, version: r.version, you: r.you, view: 'waiting' });
      } catch (e) { flash(e.message); }
      return;
    }
    if (st.online && st.session?.mode === 'group' && ROOM_ACTIONS.has(action.type)) {
      try {
        const r = await api(`/api/rooms/${st.session.code}/actions`, { action, actorId: st.activeId });
        localDispatch({ type: 'SYNC_ROOM', room: r.room, version: r.version, flash: r.flash });
      } catch (e) { flash(e.message); }
      return;
    }
    localDispatch(action);
  }, [server.available, flash]);

  /** Join a room from this phone (room code typed, or opened from the QR / join link). */
  const joinRoom = useCallback(async (rawCode, name) => {
    const code = normalizeCode(rawCode);
    const st = stateRef.current;
    if (!server.available) {
      if (st.session?.code === code) return { error: 'You’re already in this room on this device.' };
      return { error: 'No room found with that code. Check it with the room creator.' };
    }
    try {
      const r = await api(`/api/rooms/${code}/actions`, { action: { type: 'JOIN_ROOM', name } });
      localDispatch({ type: 'ENTER_ROOM', room: r.room, version: r.version, you: r.you, view: 'waiting', flash: { id: String(Date.now()), msg: `You joined ${r.room.participants.find((p) => p.id === r.room.session.creatorId)?.name || 'the'}'s room`, tone: 'success' } });
      return { ok: true };
    } catch (e) {
      return { error: /not found/i.test(e.message) ? 'No room found with that code. Check it with the room creator.' : e.message };
    }
  }, [server.available]);

  const lookupRoom = useCallback(async (rawCode) => {
    if (!server.available) return null;
    try { return (await api(`/api/rooms/${normalizeCode(rawCode)}`)).room; } catch { return null; }
  }, [server.available]);

  // Live updates for the room this phone is in.
  const code = state.online && state.session?.mode === 'group' ? state.session.code : null;
  useEffect(() => {
    if (!code || !server.available || typeof EventSource === 'undefined') return;
    let failures = 0;
    const es = new EventSource(`/api/rooms/${code}/events`);
    es.onmessage = (e) => {
      failures = 0;
      try { const d = JSON.parse(e.data); localDispatch({ type: 'SYNC_ROOM', room: d.room, version: d.version }); } catch { /* ignore */ }
    };
    es.onerror = async () => {
      failures += 1;
      if (failures === 3) {
        try { await api(`/api/rooms/${code}`); } catch (err) {
          if (/no room/i.test(err.message)) { es.close(); localDispatch({ type: 'RESET', keepSaved: true }); flash('That room has ended or the live server restarted.', 'warn'); }
        }
      }
    };
    return () => es.close();
  }, [code, server.available, flash]);

  const derived = useMemo(() => {
    const s = state.session;
    const restaurant = s?.restaurantId ? getRestaurant(s.restaurantId) : null;
    const bills = computeBills({ participants: state.participants, cart: state.cart, resolveItem: (line) => resolveLine(restaurant, line), fees: FEE_CONFIG });
    const isGroup = s?.mode === 'group';
    const isSolo = s?.mode === 'solo';
    const active = state.participants.find((p) => p.id === state.activeId) || null;
    const isCreator = !!s && state.activeId === s.creatorId;
    const creator = state.participants.find((p) => p.id === s?.creatorId) || null;
    const paidCount = state.participants.filter((p) => state.payments[p.id]?.status === 'paid').length;
    const allPaid = state.participants.length > 0 && paidCount === state.participants.length;
    const noMealParticipants = bills.perParticipant.filter((b) => b.mealCount === 0);

    // Address phones use when they scan the QR.
    let joinBase = null;
    if (server.available) {
      const here = currentPageBase();
      joinBase = isPhoneReachable(here) ? here : server.lanUrls[0] || null;
    }
    const joinUrl = isGroup && joinBase ? buildJoinUrl(joinBase, { code: s.code }) : null;
    return { restaurant, bills, isGroup, isSolo, active, isCreator, creator, paidCount, allPaid, noMealParticipants, joinUrl };
  }, [state, server]);

  // The creator's device settles demo friends' simulated payments a moment after the cart locks.
  const demoKey = state.session?.locked && derived.isCreator
    ? state.participants.filter((p) => p.demo && state.payments[p.id]?.status !== 'paid').map((p) => p.id).join(',')
    : '';
  useEffect(() => {
    if (!demoKey) return;
    const ids = demoKey.split(',');
    const timers = ids.map((id, i) => setTimeout(() => dispatch({ type: 'DEMO_PAY', id, ref: 'DEMO-' + Math.random().toString(36).slice(2, 7).toUpperCase() }), 1600 + i * 1100));
    return () => timers.forEach(clearTimeout);
  }, [demoKey, dispatch]);

  const value = useMemo(() => ({ state, dispatch, joinRoom, lookupRoom, server, ...derived }), [state, dispatch, joinRoom, lookupRoom, server, derived]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

// Pure order/room logic, shared by the browser and the live room server (server/rooms.js).
// No React, no DOM: the server runs this exact reducer so every phone in a room follows the same rules.
//
// A "session" is one order: solo (one participant, "You") or a SplitCart group room.
// `activeId` is "who is acting": on a phone it's that phone's participant; on the server it's the
// participant who sent the action.

import { FIRSTBITE_CONFIG, FEE_CONFIG } from '../config/fees.js';
import { getMenuItem, getRestaurant, getTasting } from '../data/restaurants.js';
import { canAddTasting, hasMeal, isMeal, pruneOrphanTastings } from '../lib/firstbite.js';
import { generateRoomCode, makeId, validateName } from '../lib/room.js';

export const SOLO_ID = 'solo-you';
export const DEMO_NAMES = ['Riya', 'Kabir', 'Sana', 'Arjun', 'Meher', 'Vivaan', 'Ishita'];

/** Room fields every device shares. Everything else in state is local to one device. */
export const SHARED_KEYS = ['session', 'participants', 'cart', 'payments', 'order', 'trackingStage', 'feedback'];
export const pickShared = (state) => Object.fromEntries(SHARED_KEYS.map((k) => [k, state[k]]));

/** Actions that change a group room (sent to the live server when the room is online). */
export const ROOM_ACTIONS = new Set([
  'JOIN_ROOM', 'REMOVE_PARTICIPANT', 'ADD_DEMO_FRIEND', 'DEMO_PAY',
  'ADD_ITEM', 'ADD_TASTING', 'REMOVE_TASTING', 'SET_QTY', 'REMOVE_LINE',
  'LOCK_CART', 'UNLOCK_CART', 'PAY_START', 'PAY_RESULT', 'PLACE_ORDER', 'ADVANCE_TRACKING', 'SUBMIT_FEEDBACK',
]);

export const initialState = {
  view: 'home',
  online: false, // true when this group room lives on the live room server (shared across phones)
  session: null, // { mode: 'solo'|'group', restaurantId, code, creatorId, createdAt, locked }
  participants: [], // [{ id, name, joinedAt, demo? }]
  activeId: null, // this device's participant
  cart: [], // [{ lineId, ownerId, kind: 'meal'|'tasting', itemId, qty, choice, addons }]
  payments: {}, // { [participantId]: { status, method, ref, attempts } }
  order: null, // { id, placedAt, snapshot, delivered }
  trackingStage: 0,
  feedback: {}, // { [orderLineId]: { rating, comment, at } }
  savedForNext: [], // mock "future order" (local to this device)
  flash: null, // { id, msg, tone } one-off message for the UI to toast
  joinPrefill: null, // room code to pre-fill on the Join screen (from a QR / join link)
  fbPromptSeen: false, // FirstBite pop-up already shown in this order (local)
  roomVersion: 0, // last live-room version applied on this device
};

const keep = (state) => ({ savedForNext: state.savedForNext });
const pending = () => ({ status: 'pending', method: null, ref: null, attempts: 0 });
const resetPayments = (participants) => Object.fromEntries(participants.map((p) => [p.id, pending()]));
export const flash = (msg, tone = 'info') => ({ id: Math.random().toString(36).slice(2), msg, tone });

/** Apply a cart change, then drop any FirstBite tastings that lost their regular meal, and say why. */
function withCart(state, cart) {
  const { cart: cleaned, removed } = pruneOrphanTastings(cart);
  if (removed.length === 0) return { ...state, cart: cleaned };
  const restaurant = getRestaurant(state.session?.restaurantId);
  const byOwner = {};
  removed.forEach((l) => { (byOwner[l.ownerId] = byOwner[l.ownerId] || []).push(getTasting(restaurant, l.itemId)?.name || 'tasting'); });
  const msgs = Object.entries(byOwner).map(([ownerId, names]) => {
    const who = ownerId === state.activeId ? 'you have' : `${state.participants.find((p) => p.id === ownerId)?.name || 'they'} has`;
    return `Removed FirstBite ${names.join(', ')}: ${who} no regular meal left, and tastings only come with a meal.`;
  });
  return { ...state, cart: cleaned, flash: flash(msgs.join(' '), 'warn') };
}

export function reducer(state, action) {
  const s = state.session;
  const isGroup = s?.mode === 'group';
  const isCreator = !!s && state.activeId === s.creatorId;
  const ownsLine = (line) => line && line.ownerId === state.activeId;

  switch (action.type) {
    case 'NAVIGATE':
      return { ...state, view: action.view };

    /* ---------- Solo ---------- */
    case 'START_SOLO': {
      const me = { id: SOLO_ID, name: 'You', joinedAt: Date.now() };
      return {
        ...initialState,
        ...keep(state),
        view: action.restaurantId ? 'menu' : 'restaurants',
        session: { mode: 'solo', restaurantId: action.restaurantId || null, code: null, creatorId: me.id, createdAt: Date.now(), locked: false },
        participants: [me],
        activeId: me.id,
        payments: resetPayments([me]),
      };
    }

    case 'SELECT_RESTAURANT': {
      // Solo only. Leaving a restaurant clears the cart, which also clears its FirstBite tastings.
      if (!s || isGroup || s.locked) return state;
      if (s.restaurantId === action.restaurantId) return { ...state, view: 'menu' };
      const hadTastings = state.cart.some((l) => l.kind === 'tasting');
      return {
        ...state,
        session: { ...s, restaurantId: action.restaurantId },
        cart: [],
        fbPromptSeen: false,
        view: 'menu',
        flash: state.cart.length
          ? flash(`Cart cleared for the new restaurant${hadTastings ? ', including FirstBite tastings (they must come from the same restaurant as your meal)' : ''}.`, 'warn')
          : null,
      };
    }

    case 'START_FROM_SAVED': {
      const saved = state.savedForNext.find((x) => x.id === action.id);
      if (!saved) return state;
      const me = { id: SOLO_ID, name: 'You', joinedAt: Date.now() };
      return {
        ...initialState,
        ...keep(state),
        savedForNext: state.savedForNext.filter((x) => x.id !== saved.id),
        view: 'menu',
        session: { mode: 'solo', restaurantId: saved.restaurantId, code: null, creatorId: me.id, createdAt: Date.now(), locked: false },
        participants: [me],
        activeId: me.id,
        payments: resetPayments([me]),
        cart: [{ lineId: makeId('l'), ownerId: me.id, kind: 'meal', itemId: saved.dishId, qty: 1, choice: getMenuItem(getRestaurant(saved.restaurantId), saved.dishId)?.choice?.options[0] || null, addons: [] }],
        flash: flash(`Added full-size ${saved.name} to a new order.`, 'success'),
      };
    }

    /* ---------- Group room ---------- */
    case 'CREATE_ROOM': {
      const creator = { id: makeId('u'), name: action.name, joinedAt: Date.now() };
      return {
        ...initialState,
        ...keep(state),
        view: 'waiting',
        session: { mode: 'group', code: action.code || generateRoomCode(), restaurantId: action.restaurantId, creatorId: creator.id, createdAt: Date.now(), locked: false },
        participants: [creator],
        activeId: creator.id,
        payments: resetPayments([creator]),
      };
    }

    case 'JOIN_ROOM': {
      // Someone joining from their own phone (via QR / join link / room code).
      if (!isGroup) return state;
      if (s.locked) return { ...state, flash: flash('This room has locked its cart for payment. Ask the creator to reopen it.', 'error') };
      if (state.order) return { ...state, flash: flash('This room has already placed its order.', 'error') };
      if (state.participants.length >= FEE_CONFIG.maxParticipants) return { ...state, flash: flash(`This room is full (max ${FEE_CONFIG.maxParticipants} people).`, 'error') };
      const name = (action.name || '').trim().replace(/\s+/g, ' ');
      const err = validateName(name, state.participants.map((p) => p.name));
      if (err) return { ...state, flash: flash(err, 'error') };
      const p = { id: makeId('u'), name, joinedAt: Date.now() };
      return {
        ...state,
        participants: [...state.participants, p],
        activeId: p.id,
        payments: { ...state.payments, [p.id]: pending() },
        view: 'waiting',
        joinPrefill: null,
      };
    }

    case 'ADD_DEMO_FRIEND': {
      // A simulated friend who joins, picks a regular meal (and sometimes a FirstBite tasting) and pays on their own.
      if (!isGroup || s.locked || !isCreator) return state;
      if (state.participants.length >= FEE_CONFIG.maxParticipants) return { ...state, flash: flash('The room is full.', 'warn') };
      const taken = new Set(state.participants.map((p) => p.name.toLowerCase()));
      const name = DEMO_NAMES.find((n) => !taken.has(n.toLowerCase()));
      if (!name) return { ...state, flash: flash('No more demo friends available.', 'warn') };
      const restaurant = getRestaurant(s.restaurantId);
      const n = state.participants.filter((p) => p.demo).length;
      const friend = { id: makeId('u'), name, joinedAt: Date.now(), demo: true };
      const dish = restaurant.menu[(n * 2 + 1) % restaurant.menu.length];
      let cart = [...state.cart, { lineId: makeId('l'), ownerId: friend.id, kind: 'meal', itemId: dish.id, qty: 1, choice: dish.choice?.options[0] || null, addons: [] }];
      let tastingName = null;
      if (n % 2 === 0) {
        const t = (restaurant.firstBite || []).find((x) => !canAddTasting({ restaurant, cart, ownerId: friend.id, tastingId: x.id, config: FIRSTBITE_CONFIG }));
        if (t) { cart = [...cart, { lineId: makeId('t'), ownerId: friend.id, kind: 'tasting', itemId: t.id, qty: 1, choice: null, addons: [] }]; tastingName = getTasting(restaurant, t.id)?.name; }
      }
      return {
        ...state,
        participants: [...state.participants, friend],
        payments: { ...state.payments, [friend.id]: pending() },
        cart,
        flash: flash(`${name} joined and added ${dish.name}${tastingName ? ` + a FirstBite ${tastingName} tasting` : ''} (demo friend).`, 'success'),
      };
    }

    case 'DEMO_PAY': {
      // The creator's device settles a demo friend's simulated payment.
      const p = state.participants.find((x) => x.id === action.id);
      const cur = state.payments[action.id];
      if (!s?.locked || !isCreator || !p?.demo || !cur || cur.status === 'paid') return state;
      return { ...state, payments: { ...state.payments, [action.id]: { ...cur, status: 'paid', method: 'upi', ref: action.ref || 'DEMO', attempts: cur.attempts + 1 } } };
    }

    case 'REMOVE_PARTICIPANT': {
      if (!isGroup || s.locked || !isCreator || action.id === s.creatorId) return state;
      const { [action.id]: _drop, ...payments } = state.payments;
      return {
        ...state,
        participants: state.participants.filter((p) => p.id !== action.id),
        payments,
        cart: state.cart.filter((l) => l.ownerId !== action.id),
      };
    }

    /* ---------- Cart (shared by both modes) ---------- */
    case 'ADD_ITEM': {
      if (!s?.restaurantId || s.locked || !state.activeId) return state;
      const addons = [...(action.addons || [])].sort();
      const existing = state.cart.find(
        (l) => isMeal(l) && l.ownerId === state.activeId && l.itemId === action.itemId && l.choice === (action.choice || null) && l.addons.join() === addons.join()
      );
      if (existing) return { ...state, cart: state.cart.map((l) => (l === existing ? { ...l, qty: Math.min(l.qty + 1, 20) } : l)) };
      return {
        ...state,
        cart: [...state.cart, { lineId: makeId('l'), ownerId: state.activeId, kind: 'meal', itemId: action.itemId, qty: 1, choice: action.choice || null, addons }],
      };
    }

    case 'ADD_TASTING': {
      if (!s?.restaurantId || s.locked || !state.activeId) return state;
      const restaurant = getRestaurant(s.restaurantId);
      const why = canAddTasting({ restaurant, cart: state.cart, ownerId: state.activeId, tastingId: action.tastingId, config: FIRSTBITE_CONFIG });
      if (why) return { ...state, flash: flash(why, 'warn') };
      return {
        ...state,
        cart: [...state.cart, { lineId: makeId('t'), ownerId: state.activeId, kind: 'tasting', itemId: action.tastingId, qty: 1, choice: null, addons: [] }],
      };
    }

    case 'REMOVE_TASTING': {
      if (s?.locked) return state;
      return { ...state, cart: state.cart.filter((l) => !(l.kind === 'tasting' && l.ownerId === state.activeId && l.itemId === action.tastingId)) };
    }

    case 'SET_QTY': {
      if (s?.locked) return state;
      const line = state.cart.find((l) => l.lineId === action.lineId);
      if (!ownsLine(line)) return state; // ownership enforced here, not just in the UI
      if (line.kind === 'tasting' && action.qty > FIRSTBITE_CONFIG.maxPerPersonPerTasting) return state;
      if (action.qty <= 0) return withCart(state, state.cart.filter((l) => l !== line));
      return { ...state, cart: state.cart.map((l) => (l === line ? { ...l, qty: Math.min(action.qty, 20) } : l)) };
    }

    case 'REMOVE_LINE': {
      if (s?.locked) return state;
      const line = state.cart.find((l) => l.lineId === action.lineId);
      if (!ownsLine(line)) return state;
      return withCart(state, state.cart.filter((l) => l !== line));
    }

    /* ---------- Checkout ---------- */
    case 'LOCK_CART': {
      if (!s || !isCreator || (!isGroup && !hasMeal(state.cart, state.activeId))) return state;
      return { ...state, session: { ...s, locked: true }, payments: resetPayments(state.participants), view: isGroup ? 'payment' : 'checkout' };
    }

    case 'UNLOCK_CART':
      // Re-opening invalidates the amounts, so every payment resets (simulated refund of paid amounts).
      if (!s || !isCreator || state.order) return state;
      return { ...state, session: { ...s, locked: false }, payments: resetPayments(state.participants), view: 'cart' };

    case 'PAY_START': {
      const cur = state.payments[action.id];
      if (!s?.locked || action.id !== state.activeId || !cur || cur.status === 'paid' || cur.status === 'processing') return state;
      return { ...state, payments: { ...state.payments, [action.id]: { ...cur, status: 'processing', method: action.method, attempts: cur.attempts + 1 } } };
    }

    case 'PAY_RESULT': {
      const cur = state.payments[action.id];
      if (!cur || cur.status !== 'processing' || action.id !== state.activeId) return state;
      return { ...state, payments: { ...state.payments, [action.id]: { ...cur, status: action.ok ? 'paid' : 'failed', ref: action.ok ? action.ref : null } } };
    }

    case 'PLACE_ORDER': {
      const allPaid = state.participants.length > 0 && state.participants.every((p) => state.payments[p.id]?.status === 'paid');
      if (!s || !isCreator || !allPaid || state.order) return state;
      return { ...state, order: { id: action.orderId, placedAt: Date.now(), snapshot: action.snapshot }, trackingStage: 0, view: 'confirmation' };
    }

    case 'ADVANCE_TRACKING': {
      if (!state.order || !isCreator) return state;
      const stage = Math.min(state.trackingStage + 1, action.max);
      // Reaching the last stage completes the order, which unlocks FirstBite feedback and full-size reorder.
      return { ...state, trackingStage: stage, order: stage === action.max ? { ...state.order, delivered: true } : state.order };
    }

    /* ---------- After delivery ---------- */
    case 'SUBMIT_FEEDBACK': {
      const line = state.order?.snapshot.perParticipant.flatMap((p) => p.lines.map((l) => ({ ...l, ownerId: p.participantId }))).find((l) => l.lineId === action.lineId);
      if (!line || line.kind !== 'tasting' || line.ownerId !== state.activeId || !state.order?.delivered) return state;
      if (!action.rating) return { ...state, flash: flash('Pick a star rating first.', 'warn') };
      return { ...state, feedback: { ...state.feedback, [line.lineId]: { rating: action.rating, comment: (action.comment || '').trim().slice(0, 200), at: Date.now() } } };
    }

    case 'SAVE_FULL_DISH': {
      const snap = state.order?.snapshot;
      const owner = snap?.perParticipant.find((p) => p.lines.some((l) => l.lineId === action.lineId));
      const line = owner?.lines.find((l) => l.lineId === action.lineId);
      if (!line || owner.participantId !== state.activeId || !state.order.delivered) return state;
      if (state.savedForNext.some((x) => x.fromLine === line.lineId)) return state;
      return {
        ...state,
        savedForNext: [...state.savedForNext, { id: makeId('s'), fromLine: line.lineId, restaurantId: snap.restaurantId, restaurantName: snap.restaurantName, dishId: line.dishId, name: line.name, forName: owner.name }],
        flash: flash(`Full-size ${line.name} saved to your next order (mock).`, 'success'),
      };
    }

    case 'REMOVE_SAVED':
      return { ...state, savedForNext: state.savedForNext.filter((x) => x.id !== action.id) };

    /* ---------- Local-only (this device) ---------- */
    case 'FB_PROMPT_SEEN':
      return { ...state, fbPromptSeen: true };

    case 'SET_JOIN_PREFILL':
      return { ...state, view: 'join', joinPrefill: action.code || null };

    case 'ENTER_ROOM':
      // After creating/joining a room on the live server: adopt the server's room, remember who we are here.
      return { ...initialState, ...keep(state), ...action.room, online: true, roomVersion: action.version || 0, activeId: action.you, view: action.view || 'waiting', flash: action.flash || null };

    case 'SYNC_ROOM': {
      // A newer copy of the shared room from the live server.
      if (!isGroup || !state.online || action.room?.session?.code !== s.code) return state;
      if ((action.version || 0) <= state.roomVersion) return action.flash ? { ...state, flash: action.flash } : state; // stale copy
      const room = action.room;
      if (!room.participants.some((p) => p.id === state.activeId)) {
        return { ...initialState, ...keep(state), flash: flash('You were removed from the room by its creator.', 'warn') };
      }
      let view = state.view;
      if (!s.locked && room.session.locked && ['waiting', 'menu', 'cart', 'bills'].includes(view)) view = 'payment';
      if (s.locked && !room.session.locked && view === 'payment') view = 'cart';
      if (!state.order && room.order) view = 'confirmation';
      return { ...state, ...room, roomVersion: action.version || state.roomVersion, view, flash: action.flash || state.flash };
    }

    case 'FLASH':
      return { ...state, flash: flash(action.msg, action.tone) };

    case 'RESET':
      return { ...initialState, savedForNext: action.keepSaved ? state.savedForNext : [] };

    default:
      return state;
  }
}

// In-memory room store for live SplitCart rooms. Runs the same reducer as the browser,
// so the rules (ownership, FirstBite eligibility, stock, payment gating) are identical everywhere.
import { reducer, initialState, pickShared } from '../src/state/reducer.js';
import { getRestaurant } from '../src/data/restaurants.js';
import { generateRoomCode, validateName } from '../src/lib/room.js';

const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export function createRoomStore() {
  const rooms = new Map(); // code -> { room, updatedAt, version }
  const listeners = new Map(); // code -> Set<fn>

  const emit = (code) => {
    const entry = rooms.get(code);
    for (const fn of listeners.get(code) || []) {
      try { fn(entry); } catch { /* listener gone */ }
    }
  };

  const sweep = () => {
    const now = Date.now();
    for (const [code, e] of rooms) if (now - e.updatedAt > ROOM_TTL_MS && !(listeners.get(code)?.size)) rooms.delete(code);
  };

  return {
    get(code) {
      return rooms.get(code) || null;
    },

    create({ restaurantId, name }) {
      sweep();
      if (!getRestaurant(restaurantId)) return { error: 'Unknown restaurant.' };
      const nameErr = validateName(name);
      if (nameErr) return { error: nameErr };
      let code;
      do { code = generateRoomCode(); } while (rooms.has(code));
      const next = reducer(initialState, { type: 'CREATE_ROOM', restaurantId, name: name.trim().replace(/\s+/g, ' '), code });
      const entry = { room: pickShared(next), updatedAt: Date.now(), version: 1 };
      rooms.set(code, entry);
      return { entry, you: next.activeId };
    },

    apply(code, action, actorId) {
      const entry = rooms.get(code);
      if (!entry) return { error: 'Room not found. It may have expired.', status: 404 };
      const isJoin = action?.type === 'JOIN_ROOM';
      if (!isJoin && !entry.room.participants.some((p) => p.id === actorId)) {
        return { error: 'You are not in this room.', status: 403 };
      }
      const before = { ...initialState, ...entry.room, activeId: isJoin ? null : actorId };
      const after = reducer(before, action);
      const flash = after.flash !== before.flash ? after.flash : null;
      const room = pickShared(after);
      const changed = SHARED_CHANGED(entry.room, room);
      if (!changed && flash?.tone === 'error') return { error: flash.msg, status: 400 };
      if (changed) {
        entry.room = room;
        entry.updatedAt = Date.now();
        entry.version += 1;
        emit(code);
      }
      return { entry, you: isJoin ? after.activeId : actorId, flash };
    },

    subscribe(code, fn) {
      if (!listeners.has(code)) listeners.set(code, new Set());
      listeners.get(code).add(fn);
      return () => listeners.get(code)?.delete(fn);
    },
  };
}

function SHARED_CHANGED(a, b) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

export { validateName };

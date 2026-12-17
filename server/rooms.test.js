import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomStore } from './rooms.js';

test('two phones share one room: join, order, demo friend, pay, place one order', () => {
  const store = createRoomStore();
  const { entry, you: host } = store.create({ restaurantId: 'r-bowl', name: 'Bani' });
  const code = entry.room.session.code;
  const seen = [];
  store.subscribe(code, (e) => seen.push(e.version));

  // Phone 2 joins; duplicate name is refused.
  assert.match(store.apply(code, { type: 'JOIN_ROOM', name: 'bani' }).error, /already in this room/);
  const j = store.apply(code, { type: 'JOIN_ROOM', name: 'Aman' });
  const aman = j.you;
  assert.equal(j.entry.room.participants.length, 2);

  // Strangers can't act; each person adds their own food.
  assert.equal(store.apply(code, { type: 'ADD_ITEM', itemId: 'bt-3' }, 'nobody').status, 403);
  store.apply(code, { type: 'ADD_ITEM', itemId: 'bt-4' }, host);
  store.apply(code, { type: 'ADD_ITEM', itemId: 'bt-3' }, aman);
  store.apply(code, { type: 'ADD_TASTING', tastingId: 'fb-bt-1' }, aman);

  // Aman can't remove the host's line (ownership enforced server-side).
  const hostLine = store.get(code).room.cart.find((l) => l.ownerId === host);
  store.apply(code, { type: 'REMOVE_LINE', lineId: hostLine.lineId }, aman);
  assert.ok(store.get(code).room.cart.some((l) => l.lineId === hostLine.lineId));

  // Only the creator adds a demo friend; the friend arrives with a meal.
  store.apply(code, { type: 'ADD_DEMO_FRIEND' }, aman);
  assert.equal(store.get(code).room.participants.length, 2);
  store.apply(code, { type: 'ADD_DEMO_FRIEND' }, host);
  const friend = store.get(code).room.participants.find((p) => p.demo);
  assert.ok(friend);
  assert.ok(store.get(code).room.cart.some((l) => l.ownerId === friend.id && l.kind === 'meal'));

  // Lock, pay separately, demo friend settles, creator places one order.
  store.apply(code, { type: 'LOCK_CART' }, host);
  assert.equal(store.apply(code, { type: 'JOIN_ROOM', name: 'Late' }).status, 400);
  for (const id of [host, aman]) {
    store.apply(code, { type: 'PAY_START', id, method: 'upi' }, id);
    store.apply(code, { type: 'PAY_RESULT', id, ok: true, ref: 'X' }, id);
  }
  store.apply(code, { type: 'PLACE_ORDER', orderId: 'O1', snapshot: {} }, host);
  assert.equal(store.get(code).room.order, null, 'blocked until demo friend pays');
  store.apply(code, { type: 'DEMO_PAY', id: friend.id }, host);
  store.apply(code, { type: 'PLACE_ORDER', orderId: 'O1', snapshot: {} }, aman);
  assert.equal(store.get(code).room.order, null, 'only the creator places it');
  store.apply(code, { type: 'PLACE_ORDER', orderId: 'O1', snapshot: {} }, host);
  assert.equal(store.get(code).room.order.id, 'O1');
  assert.ok(seen.length >= 8, 'subscribers were notified of updates');
});

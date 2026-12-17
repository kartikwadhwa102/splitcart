import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canAddTasting, pruneOrphanTastings, tastingOptionsFor } from './firstbite.js';

const restaurant = {
  id: 'r1',
  firstBite: [
    { id: 't1', dishId: 'd1', available: 2, price: 50 },
    { id: 't2', dishId: 'd2', available: 0, price: 40 },
  ],
};
const config = { maxPerPersonPerTasting: 1 };
const resolveTasting = (id) => restaurant.firstBite.find((t) => t.id === id);
const meal = (ownerId) => ({ lineId: 'm' + ownerId, ownerId, itemId: 'd1', qty: 1, kind: 'meal' });
const tasting = (ownerId, itemId = 't1') => ({ lineId: 't' + ownerId + itemId, ownerId, itemId, qty: 1, kind: 'tasting' });

test('no options without a regular meal', () => {
  assert.deepEqual(tastingOptionsFor({ restaurant, cart: [], ownerId: 'a', resolveTasting, config }), []);
  assert.match(canAddTasting({ restaurant, cart: [], ownerId: 'a', tastingId: 't1', config }), /regular meal/);
});

test('sold-out and per-person limit are enforced', () => {
  const cart = [meal('a'), tasting('a')];
  assert.match(canAddTasting({ restaurant, cart, ownerId: 'a', tastingId: 't1', config }), /already added/);
  assert.match(canAddTasting({ restaurant, cart, ownerId: 'a', tastingId: 't2', config }), /sold out/);
  const opts = tastingOptionsFor({ restaurant, cart, ownerId: 'a', resolveTasting, config });
  assert.equal(opts.find((o) => o.id === 't1').status, 'added');
  assert.equal(opts.find((o) => o.id === 't2').status, 'soldout');
});

test('stock is shared across the group', () => {
  const cart = [meal('a'), meal('b'), meal('c'), tasting('a'), tasting('b')];
  assert.match(canAddTasting({ restaurant, cart, ownerId: 'c', tastingId: 't1', config }), /sold out/);
  const opts = tastingOptionsFor({ restaurant, cart, ownerId: 'c', resolveTasting, config });
  assert.equal(opts.find((o) => o.id === 't1').status, 'limit');
});

test('foreign restaurant tasting rejected', () => {
  assert.match(canAddTasting({ restaurant, cart: [meal('a')], ownerId: 'a', tastingId: 'zz', config }), /isn’t offered/);
});

test('removing the last meal prunes only that owner’s tastings', () => {
  const cart = [meal('b'), tasting('a'), tasting('b')];
  const { cart: next, removed } = pruneOrphanTastings(cart);
  assert.equal(removed.length, 1);
  assert.equal(removed[0].ownerId, 'a');
  assert.equal(next.length, 2);
});

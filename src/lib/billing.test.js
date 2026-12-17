import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBills, splitEvenly, unitPricePaise } from './billing.js';

const items = {
  a: { id: 'a', price: 289, addons: [{ id: 'x', price: 40 }] },
  b: { id: 'b', price: 59 },
  c: { id: 'c', price: 99.99 },
};
const fees = { taxRate: 0.05, deliveryFee: 49, platformFee: 15 };
const resolveItem = (line) => items[line.itemId];

test('splitEvenly always sums to the total', () => {
  for (const total of [0, 1, 4900, 4901, 1500, 9999]) {
    for (let n = 1; n <= 8; n++) {
      const parts = splitEvenly(total, n);
      assert.equal(parts.reduce((s, x) => s + x, 0), total);
      assert.ok(Math.max(...parts) - Math.min(...parts) <= 1);
    }
  }
});

test('add-ons are included in unit price', () => {
  assert.equal(unitPricePaise(items.a, ['x']), 32900);
});

test('individual bills reconcile with the group total (3 people, awkward splits)', () => {
  const participants = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  const cart = [
    { lineId: 1, ownerId: 'p1', itemId: 'a', qty: 1, addons: ['x'] },
    { lineId: 2, ownerId: 'p2', itemId: 'b', qty: 3, addons: [] },
    { lineId: 3, ownerId: 'p3', itemId: 'c', qty: 1, addons: [] },
  ];
  const { perParticipant, group, reconciles } = computeBills({ participants, cart, resolveItem, fees });
  assert.ok(reconciles);
  assert.equal(perParticipant.reduce((s, b) => s + b.total, 0), group.total);
  assert.equal(group.delivery, 4900);
  assert.deepEqual(perParticipant.map((b) => b.deliveryShare), [1634, 1633, 1633]);
  assert.deepEqual(perParticipant.map((b) => b.platformShare), [500, 500, 500]);
});

test('delivery is charged once, not per person', () => {
  const participants = Array.from({ length: 7 }, (_, i) => ({ id: 'p' + i }));
  const cart = participants.map((p, i) => ({ lineId: i, ownerId: p.id, itemId: 'b', qty: 1, addons: [] }));
  const { group, perParticipant } = computeBills({ participants, cart, resolveItem, fees });
  assert.equal(group.delivery, 4900);
  assert.equal(perParticipant.reduce((s, b) => s + b.deliveryShare, 0), 4900);
});

test('empty cart has no fees', () => {
  const { group } = computeBills({ participants: [{ id: 'p1' }], cart: [], resolveItem, fees });
  assert.equal(group.total, 0);
});

test('tastings are billed to their owner and counted separately', () => {
  const tItems = { m: { id: 'm', price: 200 }, t: { id: 't', price: 69 } };
  const participants = [{ id: 'p1' }, { id: 'p2' }];
  const cart = [
    { lineId: 1, ownerId: 'p1', itemId: 'm', qty: 1, addons: [] },
    { lineId: 2, ownerId: 'p1', itemId: 't', kind: 'tasting', qty: 1, addons: [] },
    { lineId: 3, ownerId: 'p2', itemId: 'm', qty: 1, addons: [] },
  ];
  const { perParticipant, group, reconciles } = computeBills({ participants, cart, resolveItem: (l) => tItems[l.itemId], fees });
  assert.ok(reconciles);
  assert.equal(perParticipant[0].tastingSubtotal, 6900);
  assert.equal(perParticipant[0].mealSubtotal, 20000);
  assert.equal(perParticipant[1].tastingSubtotal, 0);
  assert.equal(group.tastingSubtotal, 6900);
});

// Pure billing logic. All arithmetic is done in integer PAISE so totals reconcile exactly.
// Replaceable by a backend "quote" endpoint later — keep the same output shape.

export const toPaise = (rupees) => Math.round(rupees * 100);

export const formatINR = (paise) =>
  '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Unit price of a cart line in paise (base price + selected add-ons). */
export function unitPricePaise(menuItem, addonIds = []) {
  const addons = (menuItem.addons || []).filter((a) => addonIds.includes(a.id));
  return toPaise(menuItem.price) + addons.reduce((s, a) => s + toPaise(a.price), 0);
}

/**
 * Split `totalPaise` equally among `n` people. Leftover paise (total % n) go one each
 * to the first participants in join order, so the shares always sum to the total.
 */
export function splitEvenly(totalPaise, n) {
  if (n <= 0) return [];
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * @param {object}   args
 * @param {Array}    args.participants  [{id, name}] in join order
 * @param {Array}    args.cart          [{lineId, ownerId, itemId, qty, choice, addons}]
 * @param {Function} args.resolveItem   cart line -> priceable item (regular meal or FirstBite tasting)
 * @param {object}   args.fees          { taxRate, deliveryFee, platformFee } (rupees)
 */
export function computeBills({ participants, cart, resolveItem, fees }) {
  const n = participants.length;
  const deliveryTotal = n > 0 && cart.length > 0 ? toPaise(fees.deliveryFee) : 0;
  const platformTotal = n > 0 && cart.length > 0 ? toPaise(fees.platformFee) : 0;
  const deliveryShares = splitEvenly(deliveryTotal, n);
  const platformShares = splitEvenly(platformTotal, n);

  const perParticipant = participants.map((p, i) => {
    const lines = cart
      .filter((l) => l.ownerId === p.id)
      .map((l) => {
        const item = resolveItem(l);
        const unit = item ? unitPricePaise(item, l.addons) : 0;
        return { ...l, item, unitPaise: unit, linePaise: unit * l.qty };
      });
    const itemSubtotal = lines.reduce((s, l) => s + l.linePaise, 0);
    const tastingSubtotal = lines.filter((l) => l.kind === 'tasting').reduce((s, l) => s + l.linePaise, 0);
    const mealCount = lines.filter((l) => l.kind !== 'tasting').reduce((s, l) => s + l.qty, 0);
    const tax = Math.round(itemSubtotal * fees.taxRate);
    const deliveryShare = deliveryShares[i] || 0;
    const platformShare = platformShares[i] || 0;
    return {
      participantId: p.id,
      name: p.name,
      lines,
      itemCount: lines.reduce((s, l) => s + l.qty, 0),
      mealCount,
      itemSubtotal,
      mealSubtotal: itemSubtotal - tastingSubtotal,
      tastingSubtotal,
      tax,
      deliveryShare,
      platformShare,
      total: itemSubtotal + tax + deliveryShare + platformShare,
    };
  });

  const sum = (k) => perParticipant.reduce((s, b) => s + b[k], 0);
  const group = {
    itemSubtotal: sum('itemSubtotal'),
    tax: sum('tax'),
    delivery: deliveryTotal,
    platform: platformTotal,
    itemCount: sum('itemCount'),
    mealCount: sum('mealCount'),
    tastingSubtotal: sum('tastingSubtotal'),
  };
  group.total = group.itemSubtotal + group.tax + group.delivery + group.platform;
  const reconciles = sum('total') === group.total;

  return { perParticipant, group, reconciles };
}

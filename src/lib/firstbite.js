// Pure FirstBite rules. The store calls these so the rules hold no matter which UI triggers an action.
// A backend would enforce the same checks (eligibility, per-person limit, stock) server-side.

export const isMeal = (line) => line.kind !== 'tasting';
export const isTasting = (line) => line.kind === 'tasting';

export const hasMeal = (cart, ownerId) => cart.some((l) => l.ownerId === ownerId && isMeal(l));

/** Units of a tasting already claimed across the whole cart (all participants). */
export const claimedUnits = (cart, tastingId) =>
  cart.filter((l) => isTasting(l) && l.itemId === tastingId).reduce((s, l) => s + l.qty, 0);

/**
 * Options for one participant, each with a status:
 *  'added' | 'available' | 'soldout' | 'limit'
 * Returns [] when the participant has no regular meal — FirstBite is never shown on its own.
 */
export function tastingOptionsFor({ restaurant, cart, ownerId, resolveTasting, config }) {
  if (!restaurant || !hasMeal(cart, ownerId)) return [];
  return (restaurant.firstBite || [])
    .map((t) => resolveTasting(t.id))
    .filter(Boolean)
    .map((t) => {
      const mine = cart.filter((l) => l.ownerId === ownerId && isTasting(l) && l.itemId === t.id).reduce((s, l) => s + l.qty, 0);
      const remaining = Math.max(0, t.available - claimedUnits(cart, t.id));
      let status = 'available';
      if (mine >= config.maxPerPersonPerTasting) status = 'added';
      else if (remaining <= 0) status = t.available <= 0 ? 'soldout' : 'limit';
      return { ...t, mine, remaining, status };
    });
}

/** Why a tasting can't be added right now, or null if it can. */
export function canAddTasting({ restaurant, cart, ownerId, tastingId, config }) {
  const t = restaurant?.firstBite?.find((x) => x.id === tastingId);
  if (!t) return 'This tasting isn’t offered by this restaurant.';
  if (!hasMeal(cart, ownerId)) return 'Add a regular meal first. FirstBite tastings come alongside a meal.';
  const mine = cart.filter((l) => l.ownerId === ownerId && isTasting(l) && l.itemId === tastingId).reduce((s, l) => s + l.qty, 0);
  if (mine >= config.maxPerPersonPerTasting) return 'You’ve already added this tasting.';
  if (claimedUnits(cart, tastingId) >= t.available) return 'This tasting is sold out.';
  return null;
}

/**
 * Remove tastings whose owner no longer has a regular meal.
 * Returns the cleaned cart plus what was removed, so the UI can explain why.
 */
export function pruneOrphanTastings(cart) {
  const removed = cart.filter((l) => isTasting(l) && !hasMeal(cart, l.ownerId));
  if (removed.length === 0) return { cart, removed };
  return { cart: cart.filter((l) => !removed.includes(l)), removed };
}

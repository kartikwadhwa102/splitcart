// Builds the immutable order record sent to the restaurant (one order, solo or group).
// A backend would return this from a "place order" call.

export const newOrderId = () => 'SW' + Math.floor(100000000 + Math.random() * 900000000);

export function buildOrderSnapshot({ restaurant, bills, mode }) {
  return {
    mode,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    total: bills.group.total,
    group: bills.group,
    perParticipant: bills.perParticipant.map((b) => ({
      participantId: b.participantId,
      name: b.name,
      total: b.total,
      lines: b.lines.map((l) => ({
        lineId: l.lineId,
        kind: l.kind === 'tasting' ? 'tasting' : 'meal',
        itemId: l.itemId,
        dishId: l.kind === 'tasting' ? l.item?.dishId : l.itemId,
        name: l.item?.name,
        img: l.item?.img || null,
        portion: l.kind === 'tasting' ? l.item?.portion : null,
        qty: l.qty,
        choice: l.choice,
        addons: (l.item?.addons || []).filter((a) => (l.addons || []).includes(a.id)).map((a) => a.name),
        veg: l.item?.veg,
        linePaise: l.linePaise,
      })),
    })),
  };
}

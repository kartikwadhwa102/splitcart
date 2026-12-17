// ILLUSTRATIVE prototype values only — not official or universal Swiggy rates/taxes.
// Change them here; every bill recalculates from this config.
export const FEE_CONFIG = {
  currency: 'INR',
  taxRate: 0.05,          // applied to each participant's own item subtotal
  deliveryFee: 49,        // rupees, charged ONCE per order (solo or group), split equally in groups
  platformFee: 15,        // rupees, charged ONCE per order (solo or group), split equally in groups
  maxParticipants: 8,
};

// FirstBite behaviour (prototype assumptions, easy to change).
export const FIRSTBITE_CONFIG = {
  maxPerPersonPerTasting: 1, // a tasting is a sample, so one of each per person
  lowStockThreshold: 2,      // show "Only N left" at or below this
};

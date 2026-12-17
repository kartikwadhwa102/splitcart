// Mock restaurants and menus (fictional names). Swap for an API call later.
// Prices are in rupees. `choice` = one required pick; `addons` = optional paid extras.
// Photos: real food photography from Unsplash (free under the Unsplash License), loaded at runtime
// by the browser. If a photo can't load (offline), <FoodImage> shows a neutral placeholder instead.

const U = (id) => `https://images.unsplash.com/${id}`;
export const photoUrl = (base, w = 640) => `${base}?auto=format&fit=crop&w=${w}&q=70`;

const IMG = {
  butterChicken: U('photo-1603894584373-5ac82b2ae398'),
  northIndianSpread: U('photo-1705174427925-744646e72117'),
  dalMakhani: U('photo-1789983665266-f1a6ea13b311'),
  paneerTikka: U('photo-1793093399980-78c115de8377'),
  naan: U('photo-1794336515860-c3584f85ded7'),
  jeeraRice: U('photo-1789991184293-224a84e41900'),
  mangoLassi: U('photo-1623065422902-30a2d299bbe4'),
  teriyakiBowl: U('photo-1791386804677-815379da3e2e'),
  teriyakiChopsticks: U('photo-1791386797753-52e421960216'),
  friedRice: U('photo-1603133872878-684f208fb84b'),
  dimSum: U('photo-1523905330026-b8bd1f5f320e'),
  greenCurry: U('photo-1761315412830-2f59480377b0'),
  icedTea: U('photo-1606444006818-3e66c09f2724'),
  margherita: U('photo-1773944052252-a0053c2d1f7a'),
  pepperoni: U('photo-1777891257674-36c5532e6654'),
  penne: U('photo-1788599760377-fb4008792b0a'),
  garlicBread: U('photo-1619531040576-f9416740661b'),
  tiramisu: U('photo-1793195637395-b3d26ab27fd7'),
};
export const HERO_IMAGES = [IMG.northIndianSpread, IMG.margherita, IMG.teriyakiBowl];

// Backup route for each photo: its Unsplash photo page id. If the direct image URL fails to load,
// <FoodImage> retries through Unsplash's download link for that page (always resolves to the real file).
const PAGE = {
  butterChicken: 'sqcH2q7lkvo', northIndianSpread: 'pXgVIgHwcgM', dalMakhani: 'WR13Tw8gmsA', paneerTikka: 'WwmZjy-nVPs',
  naan: 'z5xPf6ThY4w', jeeraRice: '2wuoVk8wTzI', mangoLassi: 'KlVIYmGVRQ8', teriyakiBowl: 'vtTqQJ0hfZc',
  teriyakiChopsticks: 'R_KF4TPN8jk', friedRice: 'rQX9eVpSFz8', dimSum: 'q66grqqHpDQ', greenCurry: 'rhR7wf0aH28',
  icedTea: 'FM253_03JJw', margherita: 'Si3KnC_ILaw', pepperoni: 'fHX9cScxh4o', penne: 'ogzTpp9c7I4',
  garlicBread: 'v4q65EnsLjc', tiramisu: 'WUeM8jNKaw4',
};
const PAGE_BY_BASE = Object.fromEntries(Object.entries(PAGE).map(([k, id]) => [IMG[k], id]));
export const fallbackPhotoUrl = (base) => (PAGE_BY_BASE[base] ? `https://unsplash.com/photos/${PAGE_BY_BASE[base]}/download` : null);

export const RESTAURANTS = [
  {
    id: 'r-punjab',
    name: 'Punjab Tandoor House',
    cuisine: 'North Indian · Tandoor',
    rating: 4.4,
    eta: '30–35 min',
    cover: IMG.northIndianSpread,
    hue: 18,
    // FirstBite: restaurant-defined tasting portions (illustrative mock values, not official prices).
    firstBite: [
      { id: 'fb-pt-1', dishId: 'pt-1', portion: 'Tasting bowl · approx. 100 g', price: 79, available: 5 },
      { id: 'fb-pt-2', dishId: 'pt-3', portion: '2 pieces', price: 69, available: 3 },
      { id: 'fb-pt-3', dishId: 'pt-6', portion: 'Small glass · 150 ml', price: 39, available: 0 },
    ],
    menu: [
      { id: 'pt-1', name: 'Butter Chicken', desc: 'Smoky tandoori chicken in a silky tomato-butter gravy.', price: 289, veg: false, img: IMG.butterChicken,
        choice: { label: 'Spice level', options: ['Mild', 'Medium', 'Hot'] } },
      { id: 'pt-2', name: 'Dal Makhani', desc: 'Black lentils slow-cooked overnight with cream.', price: 219, veg: true, img: IMG.dalMakhani },
      { id: 'pt-3', name: 'Paneer Tikka', desc: 'Char-grilled cottage cheese, peppers and onion.', price: 249, veg: true, img: IMG.paneerTikka,
        choice: { label: 'Spice level', options: ['Mild', 'Medium', 'Hot'] } },
      { id: 'pt-4', name: 'Garlic Naan', desc: 'Tandoor-baked flatbread with garlic butter.', price: 59, veg: true, img: IMG.naan,
        addons: [{ id: 'cheese', name: 'Cheese stuffed', price: 40 }] },
      { id: 'pt-5', name: 'Jeera Rice', desc: 'Basmati rice tempered with cumin.', price: 149, veg: true, img: IMG.jeeraRice },
      { id: 'pt-6', name: 'Mango Lassi', desc: 'Chilled yoghurt blended with mango.', price: 89, veg: true, img: IMG.mangoLassi,
        addons: [{ id: 'malai', name: 'Extra malai', price: 20 }] },
    ],
  },
  {
    id: 'r-bowl',
    name: 'Bowl Theory',
    cuisine: 'Asian · Rice bowls',
    rating: 4.3,
    eta: '25–30 min',
    cover: IMG.teriyakiChopsticks,
    hue: 140,
    firstBite: [
      { id: 'fb-bt-1', dishId: 'bt-4', portion: 'Tasting cup · approx. 90 g', price: 75, available: 4 },
      { id: 'fb-bt-2', dishId: 'bt-3', portion: '2 dumplings', price: 59, available: 6 },
      { id: 'fb-bt-3', dishId: 'bt-1', portion: 'Mini bowl · approx. 120 g', price: 89, available: 2 },
    ],
    menu: [
      { id: 'bt-1', name: 'Teriyaki Chicken Bowl', desc: 'Glazed chicken, sticky rice, sesame greens.', price: 299, veg: false, img: IMG.teriyakiBowl,
        choice: { label: 'Base', options: ['Sticky rice', 'Brown rice', 'Noodles'] } },
      { id: 'bt-2', name: 'Veg Fried Rice Bowl', desc: 'Wok-tossed rice with carrots, peas and spring onion.', price: 259, veg: true, img: IMG.friedRice,
        choice: { label: 'Spice level', options: ['Mild', 'Medium', 'Hot'] } },
      { id: 'bt-3', name: 'Veg Dim Sum (6 pc)', desc: 'Steamed dumplings with chilli oil.', price: 199, veg: true, img: IMG.dimSum },
      { id: 'bt-4', name: 'Thai Green Curry', desc: 'Coconut curry with vegetables and jasmine rice.', price: 279, veg: true, img: IMG.greenCurry,
        addons: [{ id: 'tofu', name: 'Add tofu', price: 50 }] },
      { id: 'bt-5', name: 'Iced Lemon Tea', desc: 'House-brewed, lightly sweet.', price: 99, veg: true, img: IMG.icedTea },
    ],
  },
  {
    id: 'r-slice',
    name: 'Slice Republic',
    cuisine: 'Pizza · Italian',
    rating: 4.2,
    eta: '35–40 min',
    cover: IMG.margherita,
    hue: 0,
    firstBite: [
      { id: 'fb-sr-1', dishId: 'sr-5', portion: 'Mini jar · approx. 70 g', price: 69, available: 4 },
      { id: 'fb-sr-2', dishId: 'sr-3', portion: 'Tasting cup · approx. 100 g', price: 65, available: 0 },
      { id: 'fb-sr-3', dishId: 'sr-2', portion: '1 slice', price: 79, available: 5 },
    ],
    menu: [
      { id: 'sr-1', name: 'Margherita Pizza', desc: 'San Marzano tomato, mozzarella, basil.', price: 249, veg: true, img: IMG.margherita,
        choice: { label: 'Size', options: ['Regular', 'Medium'] }, addons: [{ id: 'xcheese', name: 'Extra cheese', price: 45 }] },
      { id: 'sr-2', name: 'Pepperoni Pizza', desc: 'Spicy pepperoni, mozzarella, oregano.', price: 349, veg: false, img: IMG.pepperoni,
        choice: { label: 'Size', options: ['Regular', 'Medium'] } },
      { id: 'sr-3', name: 'Penne Arrabbiata', desc: 'Penne in a fiery tomato-garlic sauce.', price: 229, veg: true, img: IMG.penne },
      { id: 'sr-4', name: 'Garlic Bread', desc: 'Toasted baguette, herb butter.', price: 129, veg: true, img: IMG.garlicBread,
        addons: [{ id: 'cheesy', name: 'Make it cheesy', price: 35 }] },
      { id: 'sr-5', name: 'Tiramisu', desc: 'Espresso-soaked layers with mascarpone.', price: 189, veg: true, img: IMG.tiramisu },
    ],
  },
];

export const getRestaurant = (id) => RESTAURANTS.find((r) => r.id === id) || null;

export const getMenuItem = (restaurant, itemId) =>
  restaurant?.menu.find((m) => m.id === itemId) || null;

/** A FirstBite option enriched with its linked full-size dish (name, photo, veg flag). */
export function getTasting(restaurant, tastingId) {
  const t = restaurant?.firstBite?.find((x) => x.id === tastingId);
  if (!t) return null;
  const dish = getMenuItem(restaurant, t.dishId);
  if (!dish) return null;
  return { ...t, name: dish.name, img: dish.img, veg: dish.veg, fullPrice: dish.price, isTasting: true, addons: [] };
}

/** Resolve any cart line (regular meal or FirstBite tasting) to priceable item data. */
export function resolveLine(restaurant, line) {
  return line.kind === 'tasting' ? getTasting(restaurant, line.itemId) : getMenuItem(restaurant, line.itemId);
}

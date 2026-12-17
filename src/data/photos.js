// Real food photos from Wikimedia Commons (openly licensed), keyed by menu dish id.
// They load from Wikimedia when the app is online; if one fails, the UI falls back to the emoji tile.
// Every entry keeps author + licence so the in-app "Photo credits" list can attribute it.
// To swap in your own photos later, replace `file` with a `src` URL or a bundled import.

export const PHOTOS = {
  // Punjab Tandoor House
  'pt-1': { file: 'Butter_Chicken_with_Naan.JPG', author: 'Hubie', license: 'CC BY-SA 3.0' },
  'pt-2': { file: 'Dal_Makhani.jpg', author: 'Charles Haynes', license: 'CC BY-SA 2.0' },
  'pt-3': { file: 'Paneer_Tikka_(2172840954).jpg', author: 'Jamie from Toronto', license: 'CC BY 2.0' },
  'pt-4': { file: 'Garlic_Naan.JPG', author: 'Durvankur Patil', license: 'CC BY-SA' },
  'pt-5': { file: 'Jeera-rice.JPG', author: 'Sonia Goyal', license: 'CC BY-SA 2.0' },
  'pt-6': { file: 'Lassi_4.jpg', author: 'Radhika41', license: 'CC BY-SA 4.0' },
  // Bowl Theory
  'bt-1': { file: 'Chicken_teriyaki.jpg', author: 'Blue Lotus (Flickr)', license: 'CC BY 2.0' },
  'bt-2': { file: 'Chilly_Paneer_BabyCorn.JPG', author: 'Er.vishalmehta83', license: 'CC BY-SA 4.0' },
  'bt-3': { file: 'Jjin-mandu_3.jpg', author: 'Chloe Lim', license: 'CC BY 2.0' },
  'bt-4': { file: 'Thai_Green_Curry_with_Rice.jpg', author: 'Kenamparo', license: 'see file page' },
  'bt-5': { file: 'Iced_lemon_tea.jpg', author: 'karendotcom127', license: 'CC BY 2.0' },
  // Slice Republic
  'sr-1': { file: 'Margarhita_Pizza_(475913949).jpg', author: 'Mack Male', license: 'CC BY-SA 2.0' },
  'sr-2': { file: 'Pepperoni_pizza.jpg', author: 'Jon Sullivan', license: 'Public domain' },
  'sr-3': { file: "Penne_all'arrabbiata.jpg", author: 'DC', license: 'CC BY-SA 3.0' },
  'sr-4': { file: 'Garlic_bread.jpg', author: 'ElenaSuggests', license: 'see file page' },
  'sr-5': { file: 'Tiramisu_at_Pizzeria_Antico_(26176986453).jpg', author: 'Ruth Hartnup', license: 'CC BY 2.0' },
};

// Each restaurant's cover photo reuses one of its own dishes.
export const RESTAURANT_COVER = { 'r-punjab': 'pt-1', 'r-bowl': 'bt-4', 'r-slice': 'sr-1' };

// Wikimedia serves a resized copy at standard widths through Special:FilePath.
const STANDARD_WIDTHS = [330, 500, 960];
export function photoUrl(dishId, width = 500) {
  const p = PHOTOS[dishId];
  if (!p) return null;
  if (p.src) return p.src;
  const w = STANDARD_WIDTHS.find((x) => x >= width) || 960;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.file)}?width=${w}`;
}

export const photoPage = (dishId) =>
  PHOTOS[dishId] ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(PHOTOS[dishId].file)}` : null;

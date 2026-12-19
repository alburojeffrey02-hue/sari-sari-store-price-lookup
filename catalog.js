import { lineCost, codeKey } from './pricing.js';
const aliases = {
  kape: ['coffee', 'cafe', 'nescafe', 'kopiko', 'great taste'],
  gatas: ['milk', 'bear brand'],
  asukal: ['sugar'],
  tinapay: ['bread'],
  sabon: ['soap', 'detergent'],
  tubig: ['water'],
  mantika: ['cooking oil'],
  suka: ['vinegar'],
  toyo: ['soy sauce'],
  sardinas: ['sardines'],
  kendi: ['candy'],
  pansit: ['pancit'],
  pcs: ['pieces', 'piece'],
  pc: ['piece'],
  pkt: ['pack'],
  kg: ['kilogram'],
  ml: ['milliliter'],
  ltr: ['liter'],
  g: ['gram'],
};

function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)\s*(?:pcs?|pieces?)\b/g, '$1pcs')
    .replace(/(\d)\s+(?=(?:g|kg|ml|l)\b)/g, '$1')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();
}

export function filterProducts(products, filter, search) {
  const match =
    search.trim() && products.find((p) => p.barcode && codeKey(p.barcode) === codeKey(search));
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  return products.filter((item) => {
    if (filter === 'Favorites' ? !item.favorite : filter !== 'All' && item.category !== filter)
      return false;
    if (match) return item.id === match.id;
    if (!terms.length) return true;
    const text = normalize(
      [item.name, item.brand, item.category, item.unit_size, item.barcode].join(' '),
    );
    return terms.every((term) => {
      if (/^\d+(?:\.\d+)?(?:kg|g|ml|l|pcs)$/.test(term)) return text.split(' ').includes(term);
      return (
        text.includes(term) ||
        (Object.prototype.hasOwnProperty.call(aliases, term) &&
          aliases[term].some((a) => text.includes(a)))
      );
    });
  });
}

export function adjust(counts, id, delta) {
  const next = { ...counts, [id]: (counts[id] || 0) + delta };
  if (next[id] <= 0) delete next[id];
  return next;
}

export function summarize(products, counts) {
  const lines = products
    .filter((item) => counts[item.id])
    .map((item) => ({
      ...item,
      quantity: counts[item.id],
      subtotal: lineCost(item, counts[item.id]),
    }));
  return {
    lines,
    total: lines.reduce((sum, line) => sum + line.subtotal, 0),
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}

export const pesos = (cents) => '₱' + (cents / 100).toFixed(2);

export function cashCents(input) {
  const value = input.trim().replace(',', '.');
  if (!/^\d{1,10}(\.\d{0,2})?$/.test(value)) return null;
  return Math.round(Number(value) * 100);
}

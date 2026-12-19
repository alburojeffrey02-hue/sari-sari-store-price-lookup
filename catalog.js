export function filterProducts(products, filter, search) {
  const term = search.trim().toLowerCase();
  return products.filter(
    (item) =>
      (filter === 'All' || (filter === 'Favorites' ? item.favorite : item.category === filter)) &&
      [item.name, item.brand, item.category].some((value) => value?.toLowerCase().includes(term)),
  );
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
      subtotal: Math.round(Number(item.price).toFixed(2) * 100) * counts[item.id],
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

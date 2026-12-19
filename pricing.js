export function codeKey(value) {
  const code = (value || '').trim();
  // iOS often reports UPC-A as EAN-13 with a leading zero.
  return /^\d{12}$/.test(code) ? '0' + code : code;
}
export function validCode(code) {
  return typeof code === 'string' && /^[\x20-\x7e]{1,128}$/.test(code) && code.trim() === code;
}
function identity(item) {
  return [item.name, item.brand || 'Generic', item.unit_size || '1 piece']
    .map((value) =>
      value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/^(\d+)(pieces?|pcs?)$/, '$1pc'),
    )
    .join('|');
}
export function conflict(items, next) {
  const others = items.filter((p) => p.id !== next.id);
  return (
    (next.barcode && others.find((p) => codeKey(p.barcode) === codeKey(next.barcode))) ||
    others.find((p) => identity(p) === identity(next))
  );
}
export const deals = (p) => JSON.parse(p?.tiers || '[]');
export const historyFor = (p) => JSON.parse(p?.history || '[]');
export const cents = (price) => Math.round(Number(price).toFixed(2) * 100);
export function validDeals(rows) {
  return (
    Array.isArray(rows) &&
    rows.length <= 30 &&
    rows.every(
      (r, i) =>
        Number.isSafeInteger(r?.qty) &&
        r.qty >= 2 &&
        r.qty <= 99999 &&
        Number.isSafeInteger(r.amount) &&
        r.amount >= 0 &&
        r.amount <= 999999999999 &&
        (!i || rows[i - 1].qty < r.qty),
    )
  );
}
export function validDetails(p) {
  if (p.barcode != null && !validCode(p.barcode)) return false;
  if (
    typeof (p.tiers ?? '[]') !== 'string' ||
    typeof (p.history ?? '[]') !== 'string' ||
    !validDeals(deals(p))
  )
    return false;
  const events = historyFor(p);
  return (
    Array.isArray(events) &&
    events.every(
      (e) =>
        typeof e?.date === 'string' &&
        Number.isFinite(Date.parse(e.date)) &&
        [e.before, e.after].every(
          (s) =>
            typeof s?.unit === 'string' &&
            Number.isSafeInteger(s.amount) &&
            s.amount >= 0 &&
            validDeals(s.deals),
        ),
    )
  );
}
function snapshot(p) {
  return { unit: p.unit_size || '1 piece', amount: cents(p.price), deals: deals(p) };
}
export function nextHistory(old, next) {
  const events = historyFor(old);
  if (old) {
    const before = snapshot(old),
      after = snapshot(next);
    if (JSON.stringify(before) !== JSON.stringify(after))
      events.unshift({ date: new Date().toISOString(), before, after });
  }
  return JSON.stringify(events);
}
export async function saveProduct(db, p) {
  const fields = [p.name, p.brand, p.unit_size, p.price, p.category, p.barcode || null, p.tiers];
  if (!p.id)
    return db.runAsync(
      'INSERT INTO products(name,brand,unit_size,price,category,barcode,tiers,stock,low_at) VALUES(?,?,?,?,?,?,?,?,?)',
      [...fields, p.stock ?? null, p.low_at ?? 5],
    );
  await db.withExclusiveTransactionAsync(async (tx) => {
    const old = await tx.getFirstAsync('SELECT * FROM products WHERE id=?', [p.id]);
    if (!old) throw new Error('Missing product');
    await tx.runAsync(
      'UPDATE products SET name=?,brand=?,unit_size=?,price=?,category=?,barcode=?,tiers=?,history=?,stock=?,low_at=? WHERE id=?',
      [
        ...fields,
        nextHistory(old, p),
        'stock' in p ? p.stock : old.stock,
        p.low_at ?? old.low_at,
        p.id,
      ],
    );
  });
}

// Minimum cost for an exact quantity, including mixed and repeated bundles.
export function lineCost(item, quantity) {
  const unit = cents(item.price),
    rows = deals(item);
  if (!rows.length) return unit * quantity;
  const best = [0];
  for (let n = 1; n <= quantity; n++) {
    best[n] = best[n - 1] + unit;
    for (const deal of rows) {
      if (deal.qty > n) break;
      best[n] = Math.min(best[n], best[n - deal.qty] + deal.amount);
    }
  }
  return best[quantity];
}

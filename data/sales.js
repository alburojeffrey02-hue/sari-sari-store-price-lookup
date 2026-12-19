import { customerName, insertEntry } from './utang.js';
import { lineCost, cents } from '../pricing.js';

export const low = (p) => p.stock != null && p.stock <= (p.low_at ?? 5);
export const stockLabel = (p) =>
  p.stock == null
    ? 'Not tracked'
    : p.stock === 0
      ? 'Out of stock'
      : (low(p) ? 'Low · ' : '') + p.stock + ' left';
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
export const validStock = (n) => whole(n) && n <= 999999999;

export function validSale(s) {
  return (
    typeof s?.date === 'string' &&
    Number.isFinite(Date.parse(s.date)) &&
    whole(s.total) &&
    whole(s.paid) &&
    (s.customer === undefined
      ? s.paid >= s.total
      : s.paid < s.total && !!customerName(s.customer) && s.customer.length <= 60) &&
    Array.isArray(s.lines) &&
    s.lines.length > 0 &&
    s.lines.every(
      (l) =>
        typeof l?.name === 'string' &&
        l.name.trim() &&
        typeof l.unit === 'string' &&
        whole(l.quantity) &&
        l.quantity > 0 &&
        whole(l.price) &&
        whole(l.subtotal),
    ) &&
    s.lines.reduce((sum, l) => sum + l.subtotal, 0) === s.total
  );
}
export async function sales(db) {
  const rows = await db.getAllAsync('SELECT receipt FROM sales ORDER BY id DESC');
  return rows.map((row) => JSON.parse(row.receipt));
}

export async function checkout(db, basket, paid, tracking, customer) {
  const receipt = { date: new Date().toISOString(), total: basket.total, paid, lines: [] };
  if (customer !== undefined) receipt.customer = customerName(customer);
  const alerts = [];
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const line of basket.lines) {
      const p = await tx.getFirstAsync('SELECT * FROM products WHERE id=?', [line.id]);
      const q = line.quantity;
      if (
        !p ||
        !whole(q) ||
        !q ||
        p.name !== line.name ||
        p.unit_size !== line.unit_size ||
        p.price !== line.price ||
        lineCost(p, q) !== line.subtotal
      )
        throw new Error('Product or price changed. Review your basket.');
      if (tracking && p.stock != null) {
        if (p.stock < q) throw new Error(p.name + ': only ' + p.stock + ' left.');
        p.stock -= q;
        await tx.runAsync('UPDATE products SET stock=? WHERE id=?', [p.stock, p.id]);
        if (low(p)) alerts.push(p.name + ' · ' + stockLabel(p));
      }
      receipt.lines.push({
        name: p.name,
        unit: p.unit_size || '1 pc',
        quantity: q,
        price: cents(p.price),
        subtotal: line.subtotal,
      });
    }
    if (!validSale(receipt)) throw new Error('Check the basket and payment amount.');
    if (receipt.customer)
      await insertEntry(tx, {
        name: receipt.customer,
        kind: 'sale',
        amount: receipt.total - paid,
        date: receipt.date,
        note: receipt.lines
          .map((l) => l.quantity + ' × ' + l.name)
          .join(', ')
          .slice(0, 240),
      });
    await tx.runAsync('INSERT INTO sales(receipt) VALUES(?)', [JSON.stringify(receipt)]);
    await tx.runAsync(
      "INSERT INTO preferences(key,value) VALUES('changes','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1",
    );
  });
  return alerts;
}

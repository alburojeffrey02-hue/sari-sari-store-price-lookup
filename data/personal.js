import { cashCents, pesos, summarize } from '../catalog.js';

// Keep product details in the existing v4 note so both editions can read them.
export function draftCharge(products, counts, input, note) {
  const { lines, total } = summarize(products, counts);
  const amount = input.trim() ? cashCents(input) : total;
  const details = lines.map(
    (p) =>
      p.quantity +
      ' × ' +
      [p.name, p.brand === 'Generic' ? '' : p.brand, p.unit_size].filter(Boolean).join(' · ') +
      ' — ' +
      pesos(p.subtotal),
  );
  const memo = [...details, note.trim()].filter(Boolean).join('\n');
  return { lines, total, amount, memo, tooLong: memo.length > 240 };
}

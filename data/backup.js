import { codeKey, validDetails } from '../pricing.js';
export const defaults = { name: 'Juditha’s', dark: false };
const format = 'judithas-store-v2';
export const maxBytes = 10 * 1024 * 1024;

function validName(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
function validate(data) {
  const { settings, products, createdAt } = data;
  if (
    ![format, 'judithas-store-v1'].includes(data.format) ||
    !validName(createdAt) ||
    !Number.isFinite(Date.parse(createdAt)) ||
    !validName(settings?.name) ||
    settings.name.length > 48 ||
    typeof settings.dark !== 'boolean' ||
    !Array.isArray(products) ||
    !products.length
  )
    throw new Error('Invalid or empty store backup');
  const codes = new Set();
  const seen = new Set();
  for (const p of products) {
    if (
      !Number.isSafeInteger(p?.id) ||
      p.id <= 0 ||
      seen.has(p.id) ||
      !validName(p.name) ||
      !validName(p.category) ||
      ![p.brand, p.unit_size].every((x) => x === null || typeof x === 'string') ||
      !Number.isFinite(p.price) ||
      p.price < 0 ||
      p.price > Number.MAX_SAFE_INTEGER / 100 ||
      ![0, 1].includes(p.favorite)
    )
      throw new Error('Invalid product');
    if (!validDetails(p) || (p.barcode && codes.has(codeKey(p.barcode))))
      throw new Error('Invalid pricing or duplicate barcode');
    if (p.barcode) codes.add(codeKey(p.barcode));
    seen.add(p.id);
  }
  return { format, createdAt, products, settings: { name: settings.name, dark: settings.dark } };
}

export function encodeBackup(products, settings) {
  return JSON.stringify(
    validate({ format, products, settings, createdAt: new Date().toISOString() }),
  );
}
export function decodeBackup(text) {
  return validate(JSON.parse(text));
}

export async function put(db, key, value) {
  await db.runAsync('INSERT OR REPLACE INTO preferences (key,value) VALUES (?,?)', [
    key,
    JSON.stringify(value),
  ]);
}
export async function get(db, key, fallback) {
  const row = await db.getFirstAsync('SELECT value FROM preferences WHERE key=?', [key]);
  return row ? JSON.parse(row.value) : fallback;
}

export async function restore(db, data) {
  const { products, settings } = validate(data);
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM products');
    for (const p of products) {
      await tx.runAsync(
        'INSERT INTO products (id,name,brand,unit_size,price,category,favorite,barcode,tiers,history) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [
          p.id,
          p.name,
          p.brand,
          p.unit_size,
          p.price,
          p.category,
          p.favorite,
          p.barcode || null,
          p.tiers ?? '[]',
          p.history ?? '[]',
        ],
      );
    }
    await put(tx, 'settings', settings);
    await put(tx, 'changes', 0);
  });
}

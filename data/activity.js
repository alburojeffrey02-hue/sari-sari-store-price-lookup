import { conflict, codeKey } from '../pricing.js';

export const retention = 30 * 86400000;
export const reminderThreshold = 10;
export async function initializeActivity(db) {
  await db.execAsync(`
 CREATE TABLE IF NOT EXISTS trash (key INTEGER PRIMARY KEY AUTOINCREMENT, removed INTEGER NOT NULL, snapshot TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS recent (seq INTEGER PRIMARY KEY AUTOINCREMENT, product INTEGER UNIQUE NOT NULL);
 CREATE TRIGGER IF NOT EXISTS forget_deleted AFTER DELETE ON products BEGIN
 DELETE FROM recent WHERE product=OLD.id;
 END;
 CREATE TRIGGER IF NOT EXISTS trim_recent AFTER INSERT ON recent BEGIN
 DELETE FROM recent WHERE seq NOT IN (SELECT seq FROM recent ORDER BY seq DESC LIMIT 10);
 END;
 `);
  for (const event of ['INSERT', 'UPDATE', 'DELETE']) {
    await db.execAsync(`CREATE TRIGGER IF NOT EXISTS count_${event} AFTER ${event} ON products BEGIN
  INSERT INTO preferences(key,value) VALUES('changes','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1;
  END;`);
  }
  await purge(db);
}
export function purge(db, now = Date.now()) {
  return db.runAsync('DELETE FROM trash WHERE removed<=?', [now - retention]);
}
export async function recentIds(db) {
  return (await db.getAllAsync('SELECT product FROM recent ORDER BY seq DESC')).map(
    (row) => row.product,
  );
}
export async function remember(db, id) {
  await db.runAsync('INSERT OR REPLACE INTO recent(product) SELECT id FROM products WHERE id=?', [
    id,
  ]);
  return recentIds(db);
}
export async function remove(db, id, now = Date.now()) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const row = await tx.getFirstAsync('SELECT * FROM products WHERE id=?', [id]);
    if (!row) throw new Error('Missing product');
    await tx.runAsync('INSERT INTO trash(removed,snapshot) VALUES(?,?)', [
      now,
      JSON.stringify(row),
    ]);
    await tx.runAsync('DELETE FROM products WHERE id=?', [id]);
  });
}
export async function deleted(db) {
  await purge(db);
  return (await db.getAllAsync('SELECT * FROM trash ORDER BY key DESC')).map((row) => ({
    ...row,
    item: JSON.parse(row.snapshot),
  }));
}
export async function recover(db, key, now = Date.now()) {
  return db.withExclusiveTransactionAsync(async (tx) => {
    const row = await tx.getFirstAsync('SELECT snapshot FROM trash WHERE key=? AND removed>?', [
      key,
      now - retention,
    ]);
    if (!row) throw new Error('This item has expired or was already removed.');
    const p = JSON.parse(row.snapshot);
    // Backup imports can reuse old product IDs. Always restore under a fresh ID.
    const duplicate = conflict(await tx.getAllAsync('SELECT * FROM products'), { ...p, id: null });
    if (duplicate)
      throw new Error('Resolve the matching product or barcode first: ' + duplicate.name);
    await tx.runAsync(
      'INSERT INTO products(name,brand,unit_size,price,category,favorite,barcode,tiers,history,stock,low_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      [
        p.name,
        p.brand,
        p.unit_size,
        p.price,
        p.category,
        p.favorite,
        p.barcode,
        p.tiers,
        p.history,
        p.stock ?? null,
        p.low_at ?? 5,
      ],
    );
    await tx.runAsync('DELETE FROM trash WHERE key=?', [key]);
  });
}
export function acceptScan(last, code, now) {
  const key = codeKey(code);
  const repeated = last.key === key && now - last.at < 1500;
  last.key = key;
  last.at = now;
  return !repeated;
}

export async function resetCatalog(db) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const removed = Date.now();
    const rows = await tx.getAllAsync('SELECT * FROM products');
    for (const row of rows) {
      await tx.runAsync('INSERT INTO trash(removed,snapshot) VALUES(?,?)', [
        removed,
        JSON.stringify(row),
      ]);
    }
    await tx.runAsync('DELETE FROM products');
    await tx.runAsync('DELETE FROM recent');
    await tx.runAsync("DELETE FROM preferences WHERE key='changes'");
  });
}

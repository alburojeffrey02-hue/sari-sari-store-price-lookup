import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { restore, decodeBackup, encodeBackup, get, defaults } from './data/backup.js';
import { filterProducts } from './catalog.js';

const products = [
  {
    id: 1,
    name: 'Bear Brand Milk',
    brand: 'Nestlé',
    unit_size: '33g',
    price: 12.5,
    favorite: 1,
    category: 'Beverages',
  },
  {
    id: 2,
    name: 'Great Taste Coffee',
    brand: null,
    unit_size: '133g',
    price: 32,
    favorite: 0,
    category: 'Beverages',
  },
];
const settings = { name: 'My shop', dark: true };
const backup = decodeBackup(encodeBackup(products, settings));
test('aliases, sizes, accents and multi-field filters', () => {
  for (const query of ['gatas 33 g', 'nestle bear', '33g'])
    assert.deepEqual(filterProducts(products, 'All', query), [products[0]]);
  assert.deepEqual(filterProducts(products, 'Beverages', 'kape'), [products[1]]);
  assert.deepEqual(filterProducts(products, 'Favorites', 'kape'), []);
});
test('reject malformed backups before replacing data', () => {
  assert.throws(() => decodeBackup('not json'));
  for (const invalid of [
    [],
    [products[0], products[0]],
    [{ ...products[0], price: -1 }],
    [{ ...products[0], favorite: 2 }],
  ]) {
    assert.throws(() => decodeBackup(JSON.stringify({ ...backup, products: invalid })));
  }
  assert.throws(() => decodeBackup(JSON.stringify({ ...backup, format: 'other' })));
});
test('SQLite round trip and rollback after partial insert', async () => {
  const sql = new DatabaseSync(':memory:');
  sql.exec(
    'CREATE TABLE utang(id INTEGER PRIMARY KEY,name,kind,amount,note,date); CREATE TABLE sales(id INTEGER PRIMARY KEY,receipt TEXT); CREATE TABLE preferences(key TEXT PRIMARY KEY,value TEXT); CREATE TABLE products(id INTEGER PRIMARY KEY,name,brand,unit_size,price,category,favorite,barcode,tiers,history,stock,low_at);',
  );
  const db = {
    getFirstAsync: (q, args) => sql.prepare(q).get(...args),
    runAsync: (q, args = []) => sql.prepare(q).run(...args),
    async withExclusiveTransactionAsync(fn) {
      sql.exec('BEGIN');
      try {
        await fn(db);
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
  };
  const rows = () =>
    sql
      .prepare('SELECT id,name,brand,unit_size,price,category,favorite FROM products ORDER BY id')
      .all()
      .map((row) => ({ ...row }));
  assert.equal((await get(db, 'settings', defaults)).name, 'My Store');
  await restore(db, backup);
  assert.deepEqual(rows(), products);
  assert.deepEqual(await get(db, 'settings'), settings);
  sql.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON products WHEN NEW.id=2 BEGIN SELECT RAISE(ABORT,'test interruption'); END;",
  );
  await assert.rejects(
    restore(db, { ...backup, products: [{ ...products[0], price: 1 }, products[1]] }),
    /test interruption/,
  );
  assert.deepEqual(rows(), products);
  sql.close();
});

test('piece abbreviations distinguish bundles from larger quantities', () => {
  const pack = { ...products[0], unit_size: '3 pieces' };
  assert.deepEqual(filterProducts([pack, { ...pack, unit_size: '13 pieces' }], 'All', '3 pcs'), [
    pack,
  ]);
});

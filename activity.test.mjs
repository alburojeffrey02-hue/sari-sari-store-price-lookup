import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  initializeActivity,
  remove,
  recover,
  purge,
  retention,
  remember,
  recentIds,
  acceptScan,
  reminderThreshold,
} from './data/activity.js';
import { get, put } from './data/backup.js';
import { saveProduct } from './pricing.js';

async function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(`CREATE TABLE preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE products(id INTEGER PRIMARY KEY AUTOINCREMENT,name,brand,unit_size,price,category,favorite,barcode UNIQUE,tiers,history);
 INSERT INTO products VALUES(1,'Tea','Test','1 pc',4,'Food',1,'0123456789012','[{"qty":3,"amount":900}]','[]');`);
  const db = {
    execAsync: (q) => sql.exec(q),
    runAsync: (q, a = []) => sql.prepare(q).run(...a),
    getAllAsync: (q, a = []) => sql.prepare(q).all(...a),
    getFirstAsync: (q, a = []) => sql.prepare(q).get(...a),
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
  await initializeActivity(db);
  await initializeActivity(db);
  return db;
}
test('repeat frames suppressed until a pause or different barcode', () => {
  const last = {};
  assert.ok(acceptScan(last, '123456789012', 0));
  assert.ok(!acceptScan(last, '0123456789012', 800));
  assert.ok(!acceptScan(last, '123456789012', 1900));
  assert.ok(acceptScan(last, '123456789012', 3500));
  assert.ok(acceptScan(last, '555', 3510));
});
test('recent list keeps ten unique IDs, ignores missing products and removes deleted IDs', async (t) => {
  const db = await fixture(t);
  for (let i = 1; i <= 12; i++) {
    if (i > 1) db.runAsync('INSERT INTO products(id) VALUES(?)', [i]);
    await remember(db, i);
  }
  await remember(db, 5);
  assert.deepEqual(await remember(db, 99), [5, 12, 11, 10, 9, 8, 7, 6, 4, 3]);
  await remove(db, 5);
  assert.ok(!(await recentIds(db)).includes(5));
});
test('quick price changes and recovery preserve history, deals and favorites', async (t) => {
  const db = await fixture(t);
  const row = () => db.getFirstAsync('SELECT * FROM products');
  await saveProduct(db, { ...row(), price: 5.25 });
  const saved = row();
  assert.equal(JSON.parse(saved.history)[0].after.amount, 525);
  await remove(db, 1, 100);
  await recover(db, 1, 100 + retention - 1);
  assert.deepEqual({ ...row(), id: 1 }, { ...saved });
  assert.equal(db.getAllAsync('SELECT * FROM trash').length, 0);
});
test('barcode conflicts leave deleted copy intact, 30 day limit enforced', async (t) => {
  const db = await fixture(t);
  await remove(db, 1, 10);
  db.runAsync("INSERT INTO products(name,barcode) VALUES('Other','123456789012')");
  await assert.rejects(recover(db, 1, 20), /matching/);
  assert.equal(db.getAllAsync('SELECT * FROM trash').length, 1);
  await assert.rejects(recover(db, 1, 10 + retention), /expired/);
  await purge(db, 10 + retention);
  assert.equal(db.getAllAsync('SELECT * FROM trash').length, 0);
});
test('lookups do not trigger reminders, edits do, reset survives reopening', async (t) => {
  const db = await fixture(t);
  await remember(db, 1);
  assert.equal(await get(db, 'changes', 0), 0);
  for (let i = 0; i < reminderThreshold; i++) db.runAsync('UPDATE products SET price=price+1');
  assert.equal(await get(db, 'changes'), reminderThreshold);
  await put(db, 'changes', 0);
  await initializeActivity(db);
  assert.equal(await get(db, 'changes'), 0);
});

import { initializeDatabase } from './data/database.js';
import { resetCatalog } from './data/activity.js';
test('fresh catalog starts empty and stays empty after reset and restart', async (t) => {
  const db = await fixture(t);
  db.execAsync('DROP TABLE products');
  await initializeDatabase(db);
  const products = () => db.getAllAsync('SELECT * FROM products');
  assert.equal(products().length, 0);
  await put(db, 'settings', { name: 'Shop', dark: true });
  await saveProduct(db, {
    name: 'Tea',
    brand: 'Test',
    unit_size: '1 pc',
    price: 4,
    category: 'Food',
    barcode: '1234',
    tiers: '[]',
  });
  await initializeDatabase(db);
  assert.equal(products().length, 1);
  await remember(db, products()[0].id);
  await resetCatalog(db);
  await initializeDatabase(db);
  assert.equal(products().length, 0);
  assert.deepEqual(await recentIds(db), []);
  assert.equal((await get(db, 'settings')).name, 'Shop');
  await recover(db, 1);
  assert.equal(products()[0].barcode, '1234');
});
test('failed reset leaves original catalog intact', async (t) => {
  const db = await fixture(t);
  db.execAsync(
    "CREATE TRIGGER stop_reset BEFORE DELETE ON products BEGIN SELECT RAISE(ABORT,'stop'); END;",
  );
  await assert.rejects(resetCatalog(db), /stop/);
  assert.equal(db.getAllAsync('SELECT * FROM products').length, 1);
  assert.equal(db.getAllAsync('SELECT * FROM trash').length, 0);
});

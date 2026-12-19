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
 CREATE TABLE products(id INTEGER PRIMARY KEY AUTOINCREMENT,name,brand,unit_size,price,category,favorite,barcode UNIQUE,tiers,history,stock,low_at);
 INSERT INTO products VALUES(1,'Tea','Test','1 pc',4,'Food',1,'0123456789012','[{"qty":3,"amount":900}]','[]',null,5);`);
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

import { checkout, sales, low, stockLabel } from './data/sales.js';
import { summarize } from './catalog.js';
import { restore, encodeBackup, decodeBackup } from './data/backup.js';
const catalog = (db) => db.getAllAsync('SELECT * FROM products ORDER BY id');

test('upgrade preserves old products and leaves stock opt-in', async (t) => {
  const db = await fixture(t);
  db.execAsync('ALTER TABLE products DROP COLUMN stock; ALTER TABLE products DROP COLUMN low_at;');
  await initializeDatabase(db);
  await initializeDatabase(db);
  const [p] = catalog(db);
  assert.equal(p.name, 'Tea');
  assert.equal(p.stock, null);
  assert.equal(p.low_at, 5);
  assert.equal(low(p), false);
  await checkout(db, summarize([p], { 1: 1 }), 400, true);
  assert.equal(catalog(db)[0].stock, null);
});

test('bundles deduct units, low alerts include zero and sale snapshots survive edits and deletion', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  await saveProduct(db, { ...catalog(db)[0], stock: 4, low_at: 1 });
  const basket = summarize(catalog(db), { 1: 3 });
  assert.equal(basket.total, 900);
  assert.deepEqual(await checkout(db, basket, 1000, true), ['Tea · Low · 1 left']);
  assert.equal(catalog(db)[0].stock, 1);
  await checkout(db, summarize(catalog(db), { 1: 1 }), 400, true);
  assert.equal(stockLabel(catalog(db)[0]), 'Out of stock');
  await saveProduct(db, { ...catalog(db)[0], price: 8, name: 'Other' });
  await remove(db, 1);
  const receipts = await sales(db);
  assert.equal(receipts.length, 2);
  assert.equal(receipts[1].total, 900);
  assert.equal(receipts[1].lines[0].name, 'Tea');
  await recover(db, db.getFirstAsync('SELECT key FROM trash').key);
  assert.equal(catalog(db)[0].stock, 0);
});

test('stock failures, payment failures and receipt write errors roll back checkout', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  db.runAsync('UPDATE products SET stock=6');
  await saveProduct(db, { ...catalog(db)[0], id: null, barcode: null, stock: 0, name: 'Milk' });
  const basket = summarize(catalog(db), { 1: 2, 2: 1 });
  await assert.rejects(checkout(db, basket, 1200, true), /only 0/);
  await assert.rejects(checkout(db, summarize(catalog(db), { 1: 1 }), 399, true));
  db.execAsync(
    "CREATE TRIGGER fail_sale BEFORE INSERT ON sales BEGIN SELECT RAISE(ABORT,'oops'); END;",
  );
  await assert.rejects(checkout(db, summarize(catalog(db), { 1: 1 }), 400, true));
  assert.equal(catalog(db)[0].stock, 6);
  assert.deepEqual(await sales(db), []);
});

test('paused stock, sales backup, legacy restore and corrupt history', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  db.runAsync('UPDATE products SET stock=2');
  await checkout(db, summarize(catalog(db), { 1: 3 }), 1000, false);
  assert.equal(catalog(db)[0].stock, 2);
  const settings = { name: 'Test', dark: false, inventory: true };
  const backup = decodeBackup(encodeBackup(catalog(db), settings, await sales(db)));
  db.execAsync('DELETE FROM sales; DELETE FROM products');
  await restore(db, backup);
  assert.deepEqual(await sales(db), backup.sales);
  assert.equal(catalog(db)[0].stock, 2);
  assert.deepEqual(await get(db, 'settings'), settings);
  await assert.rejects(restore(db, { ...backup, sales: [{ ...backup.sales[0], total: 1 }] }));
  await assert.rejects(
    restore(db, { ...backup, products: [{ ...backup.products[0], stock: -1 }] }),
  );
  const legacy = {
    ...backup,
    format: 'judithas-store-v2',
    products: backup.products.map(({ stock, low_at, ...p }) => p),
  };
  await restore(db, legacy);
  assert.equal(catalog(db)[0].stock, null);
  assert.deepEqual(await sales(db), backup.sales);
});

import { ledger, accounts, recordEntry } from './data/utang.js';
test('full and partial credit checkout track unpaid centavos, preserve receipts and deduct stock once', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  db.runAsync('UPDATE products SET stock=6');
  const basket = summarize(catalog(db), { 1: 3 });
  await checkout(db, basket, 150, true, '  Ana   Cruz ');
  await checkout(db, basket, 0, true, 'ana cruz');
  const [a] = accounts(await ledger(db));
  assert.equal(a.balance, 1650);
  assert.equal(a.name, 'Ana Cruz');
  assert.equal(catalog(db)[0].stock, 0);
  await recordEntry(db, 'ANA CRUZ', 'payment', 650, 'Cash');
  assert.equal(accounts(await ledger(db))[0].balance, 1000);
  await assert.rejects(recordEntry(db, 'Ana Cruz', 'payment', 1001));
  await recordEntry(db, 'Ana Cruz', 'payment', 1000);
  assert.equal(accounts(await ledger(db))[0].balance, 0);
  const receipts = await sales(db);
  assert.equal(receipts.length, 2);
  assert.equal(receipts[1].customer, 'Ana Cruz');
  assert.equal(receipts[1].paid, 150);
  assert.equal(catalog(db)[0].stock, 0);
});
test('invalid credit and failed sales roll back the ledger and stock', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  db.runAsync('UPDATE products SET stock=5');
  const basket = summarize(catalog(db), { 1: 1 });
  await assert.rejects(checkout(db, basket, 0, true, '  '));
  await assert.rejects(checkout(db, basket, 400, true, 'Mia'));
  db.execAsync(
    "CREATE TRIGGER reject_sale BEFORE INSERT ON sales BEGIN SELECT RAISE(ABORT,'failure'); END;",
  );
  await assert.rejects(checkout(db, basket, 0, true, 'Mia'));
  assert.deepEqual(await ledger(db), []);
  assert.equal(catalog(db)[0].stock, 5);
});
test('manual debts, separate customers, backup round trip and older backups', async (t) => {
  const db = await fixture(t);
  await initializeDatabase(db);
  const settings = { name: 'Test', dark: false };
  await recordEntry(db, 'Ben', 'charge', 1250, 'Opening balance');
  await recordEntry(db, 'Luz', 'charge', 200);
  for (const bad of [0, -1, 1.2]) await assert.rejects(recordEntry(db, 'Ben', 'payment', bad));
  const entries = await ledger(db);
  const data = decodeBackup(encodeBackup([], settings, [], entries));
  await recordEntry(db, 'Ben', 'payment', 500);
  await restore(db, data);
  assert.deepEqual(await ledger(db), entries);
  assert.deepEqual(
    accounts(entries).map((a) => a.balance),
    [1250, 200],
  );
  await assert.rejects(restore(db, { ...data, ledger: [{ ...entries[0], kind: 'payment' }] }));
  assert.deepEqual(await ledger(db), entries);
  await restore(db, {
    ...data,
    format: 'sariscan-v3',
    sales: [
      {
        date: new Date().toISOString(),
        paid: 100,
        total: 100,
        lines: [{ name: 'Rice', unit: 'pc', quantity: 1, price: 100, subtotal: 100 }],
      },
    ],
  });
  assert.deepEqual(await ledger(db), entries);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { initializeDatabase } from './data/database.js';
import { loadStore, finishSetup } from './data/setup.js';
import { put } from './data/backup.js';

async function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  const db = {
    execAsync: (q) => sql.exec(q),
    runAsync: (q, args = []) => sql.prepare(q).run(...args),
    getFirstAsync: (q, args = []) => sql.prepare(q).get(...args),
    getAllAsync: (q) => sql.prepare(q).all(),
  };
  await initializeDatabase(db);
  return db;
}

test('Skip persists My Store even with no products and allows a later rename', async (t) => {
  const db = await fixture(t);
  assert.equal(await loadStore(db), null);
  await finishSetup(db);
  await initializeDatabase(db);
  assert.deepEqual(await loadStore(db), { name: 'My Store', dark: false });
  await put(db, 'settings', { name: 'Corner Shop', dark: true });
  assert.deepEqual(await loadStore(db), { name: 'Corner Shop', dark: true });
});

test('Continue accepts a trimmed name and leaves invalid input unsaved', async (t) => {
  const db = await fixture(t);
  for (const name of ['  ', 'x'.repeat(49)]) await assert.rejects(finishSetup(db, name));
  assert.equal(await loadStore(db), null);
  await finishSetup(db, '  Aling Ana’s  ');
  assert.equal((await loadStore(db)).name, 'Aling Ana’s');
});

test('an older catalog without settings opens directly', async (t) => {
  const db = await fixture(t);
  await db.runAsync("INSERT INTO products(name,unit_size,price,category) VALUES('Milk','pc',20,'Food')");
  assert.equal((await loadStore(db)).name, 'My Store');
  assert.equal((await db.getFirstAsync('SELECT name FROM products')).name, 'Milk');
});

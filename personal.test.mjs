import test from 'node:test';
import assert from 'node:assert/strict';
import { draftCharge } from './data/personal.js';
import { accounts } from './data/utang.js';
import { decodeBackup, encodeBackup } from './data/backup.js';
const candy = {
  id: 1,
  name: 'Candy',
  unit_size: 'piece',
  price: 2,
  tiers: '[{"qty":3,"amount":500}]',
};
const milk = { id: 2, name: 'Milk', unit_size: '250ml', price: 15 };
test('amount-only utang works on an empty catalog', () => {
  const draft = draftCharge([], {}, '25.50', '');
  assert.equal(draft.amount, 2550);
  assert.equal(draft.memo, '');
  assert.equal(draftCharge([], {}, '', '').amount, 0);
});
test('itemized utang uses bundle totals and keeps the original details in v4 backups', () => {
  const draft = draftCharge([candy, milk], { 1: 4, 2: 1 }, '', 'Morning');
  assert.equal(draft.amount, 2200);
  const row = {
    name: 'Mia',
    amount: draft.amount,
    note: draft.memo,
    date: new Date().toISOString(),
    kind: 'charge',
  };
  const data = decodeBackup(encodeBackup([], { name: 'Shop', dark: false }, [], [row]));
  assert.match(data.ledger[0].note, /4 × Candy · piece — ₱7.00/);
  assert.match(data.ledger[0].note, /1 × Milk · 250ml — ₱15.00/);
  assert.match(data.ledger[0].note, /Morning/);
  assert.equal(
    accounts([...data.ledger, { ...row, kind: 'payment', amount: 200 }])[0].balance,
    2000,
  );
});
test('manual override wins and invalid amounts never silently use product totals', () => {
  assert.equal(draftCharge([milk], { 2: 1 }, '10', '').amount, 1000);
  assert.equal(draftCharge([milk], { 2: 1 }, 'abc', '').amount, null);
  assert.equal(draftCharge([milk], { 2: 1 }, '0', '').amount, 0);
  assert.equal(draftCharge([milk], { 2: 1 }, '', 'x'.repeat(240)).tooLong, true);
});

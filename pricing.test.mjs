import test from 'node:test';
import assert from 'node:assert/strict';
import { lineCost, conflict, validDeals, nextHistory, codeKey } from './pricing.js';
import { filterProducts } from './catalog.js';
import { encodeBackup, decodeBackup, defaults } from './data/backup.js';

const candy = {
  id: 1,
  name: 'Candy',
  brand: 'Nestlé',
  unit_size: '1 piece',
  category: 'Snacks',
  price: 2,
  favorite: 1,
  barcode: '123456789012',
  tiers: JSON.stringify([
    { qty: 3, amount: 500 },
    { qty: 4, amount: 675 },
  ]),
};
test('exact minimum with repeat bundles, leftovers and mixed sizes', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((q) => lineCost(candy, q)),
    [200, 400, 500, 675, 875, 1000, 1175],
  );
  assert.equal(lineCost({ ...candy, price: 1.25 }, 4), 500);
  assert.equal(
    validDeals([
      { qty: 2, amount: 10 },
      { qty: 2, amount: 20 },
    ]),
    false,
  );
  assert.equal(validDeals([{ qty: 0, amount: 1 }]), false);
});
test('equivalent UPC and EAN match, leading zeros survive', () => {
  assert.equal(codeKey('00123456'), '00123456');
  assert.equal(filterProducts([candy], 'All', '0123456789012')[0], candy);
  assert.equal(conflict([candy], { barcode: '0123456789012', name: 'Other' }), candy);
});
test('ignore self and distinguish sizes when matching duplicates', () => {
  assert.equal(conflict([candy], candy), undefined);
  const other = { name: ' CANDY ', brand: 'Nestle', unit_size: '1 pc' };
  assert.equal(conflict([candy], other), candy);
  assert.equal(conflict([candy], { ...other, unit_size: '2 pcs' }), undefined);
});
test('history logs price changes and deal edits only', () => {
  assert.equal(nextHistory(candy, { ...candy, name: 'New' }), '[]');
  const changed = { ...candy, price: 2.25 };
  changed.history = nextHistory(candy, changed);
  const events = JSON.parse(nextHistory(changed, { ...changed, tiers: '[]' }));
  assert.equal(events.length, 2);
  assert.equal(events[1].before.amount, 200);
  assert.equal(events[1].after.amount, 225);
  assert.equal(events[0].after.deals.length, 0);
  assert.ok(Date.parse(events[0].date));
});
test('backup preserves codes, deals and history, accepts v1 and rejects corrupt rows', () => {
  const row = { ...candy, history: nextHistory({ ...candy, price: 3 }, candy) };
  const data = decodeBackup(encodeBackup([row], defaults));
  assert.deepEqual(data.products, [row]);
  const { tiers, barcode, history, ...old } = row;
  assert.deepEqual(
    decodeBackup(JSON.stringify({ ...data, format: 'judithas-store-v1', products: [old] }))
      .products,
    [old],
  );
  assert.throws(() => encodeBackup([row, { ...row, id: 2, barcode: '0123456789012' }], defaults));
  assert.throws(() => encodeBackup([{ ...row, tiers: '[{}]' }], defaults));
  assert.throws(() => encodeBackup([{ ...row, history: '[{}]' }], defaults));
});

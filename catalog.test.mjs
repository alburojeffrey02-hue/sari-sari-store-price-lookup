import test from 'node:test';
import assert from 'node:assert/strict';
import {filterProducts, adjust, summarize, cashCents} from './catalog.js';
const items = [
  {id:1, name:'Candy', category:'Snacks', unit_size:'3 pieces', price:5, favorite:1},
  {id:2, name:'Tea', brand:'Brew', category:'Beverages', price:12.35, favorite:0},
];
test('search and filters combine', () => {
  assert.deepEqual(filterProducts(items,'Favorites',' TEA '), []);
  assert.deepEqual(filterProducts(items,'Beverages','brew'), [items[1]]);
  assert.deepEqual(filterProducts(items,'Snacks',''), [items[0]]);
});
test('one quantity per bundle, centavos, removal and price updates', () => {
  const counts = adjust({1:1,2:1},2,1);
  assert.equal(summarize(items,counts).total,2970);
  assert.equal(summarize([{...items[1], price:10}],counts).total,2000);
  assert.deepEqual(adjust(counts,1,-1),{2:2});
});
test('cash validation', () => {
  assert.equal(cashCents('50,10'),5010);
  for (const value of ['','-2','2.345','1e3']) assert.equal(cashCents(value),null);
});

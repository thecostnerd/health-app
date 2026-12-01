import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || {};
const { offItem, toFoodRow } = await import('../app/public/js/online.js');

test('Open Food Facts product → per-100 g food (kcal, kJ fallback, salt → sodium mg, unknowns stay null)', () => {
  const a = offItem({ code: '4800016644504', product_name: 'SkyFlakes Crackers', brands: 'M.Y. San', serving_quantity: 25, serving_size: '25 g', nutriments: { 'energy-kcal_100g': 452, proteins_100g: 10, carbohydrates_100g: 68, fat_100g: 16, sodium_100g: 0.72, 'saturated-fat_100g': 7.2 } });
  assert.deepEqual([a.id, a.kcal, a.p, a.c, a.f, a.fib, a.sugar, a.satfat, a.sodium, a.serving_g], ['off:4800016644504', 452, 10, 68, 16, null, null, 7.2, 720, 25]);
  const b = offItem({ code: '1', product_name: 'Juice', brands: ['Del Monte', 'X'], nutriments: { energy_100g: 200, salt_100g: 0.05 } });
  assert.equal(b.kcal, 47.8); assert.equal(b.sodium, 20); assert.equal(b.brand, 'Del Monte'); assert.equal(b.serving_g, null);
  assert.equal(offItem({ code: '2', product_name: 'No energy', nutriments: { proteins_100g: 3 } }), null);
  assert.equal(offItem({ code: '3', product_name: '', nutriments: { 'energy-kcal_100g': 10 } }), null);
  const row = toFoodRow(a);
  assert.deepEqual([row.name, row.ref_qty, row.ref_unit, row.custom_name, row.custom_g, row.origin, row.barcode, row.fib], ['M.Y. San SkyFlakes Crackers', 100, 'g', 'serving', 25, 'off', 'off:4800016644504', null]);
});

import test from 'node:test'; import assert from 'node:assert/strict';
import { UNITS, U, LB_IN_G, OZ_IN_G, compatible, compatibleUnits, lineCost, unitRate, costPerBase, baseUnit, specComplete, isUnit } from '../src/lib/units';
import { groupHistory, productCostAt, nextEffectiveAt } from '../src/lib/pricing'; import { roundTo } from '../src/lib/precision'; import { ctxFromRows } from '../src/lib/ctx';

test('ضریب‌های دقیق و ساختار واحدها (اونس وزنی؛ بدون اونس مایع)', () => {
  assert.equal(LB_IN_G, 453.59237); assert.equal(OZ_IN_G, 28.349523125); assert.equal(LB_IN_G / 16, OZ_IN_G);          // 1 lb = 16 oz دقیقاً
  assert.equal(UNITS.kg.f / UNITS.g.f, 1000); assert.equal(UNITS.lb.f / UNITS.oz.f, 16); assert.equal(UNITS.lb.f / UNITS.g.f, 453.59237); assert.equal(UNITS.oz.f, 28.349523125);
  assert.deepEqual(Object.keys(UNITS), ['kg', 'g', 'lb', 'oz', 'L', 'ml', 'pack', 'piece']); assert.ok(!isUnit('floz') && !isUnit('fl oz'));
  assert.equal(UNITS.lb.sys, 'imperial'); assert.equal(UNITS.kg.sys, 'metric');
});
test('تبدیل kg ↔ g', () => {
  const c = { price: 500000, qty: 1, unit: 'kg' as U };
  assert.equal(lineCost(c, 1, 'kg'), 500000); assert.equal(lineCost(c, 1000, 'g'), 500000); assert.equal(lineCost(c, 18, 'g'), 9000); assert.equal(lineCost(c, 0.5, 'kg'), 250000);
  assert.equal(costPerBase(c), 500);                                                                                       // هر گرم
});
test('تبدیل lb ↔ oz (۱ پوند = ۱۶ اونس)', () => {
  const lb = { price: 160, qty: 1, unit: 'lb' as U };
  assert.equal(lineCost(lb, 1, 'lb'), 160); assert.equal(lineCost(lb, 16, 'oz'), 160); assert.equal(lineCost(lb, 1, 'oz'), 10); assert.equal(lineCost(lb, 8, 'oz'), 80); assert.equal(lineCost(lb, 0.5, 'lb'), 80);
  const oz = { price: 10, qty: 1, unit: 'oz' as U }; assert.equal(lineCost(oz, 16, 'oz'), 160); assert.equal(lineCost(oz, 1, 'lb'), 160);
  assert.equal(costPerBase(lb), 10); assert.equal(costPerBase(oz), 10);                                                   // قیمت هر اونس (واحد پایه‌ی امپریال)
});
test('تبدیل lb ↔ g و oz ↔ g با ضریب دقیق', () => {
  const lb = { price: 45359237, qty: 1, unit: 'lb' as U };                                                                // قیمت هر پوند = ۴۵٬۳۵۹٬۲۳۷ ⇒ هر گرم دقیقاً ۱۰۰٬۰۰۰
  assert.equal(lineCost(lb, 453.59237, 'g'), 45359237); assert.equal(lineCost(lb, 100, 'g'), 10000000); assert.equal(lineCost(lb, 1, 'g'), 100000);
  const oz = { price: 2834952, qty: 1, unit: 'oz' as U }; assert.equal(lineCost(oz, 28.349523125, 'g'), 2834952);
  const kg = { price: 1000, qty: 1, unit: 'kg' as U }; assert.equal(lineCost(kg, 1, 'lb'), Math.round(453.59237)); assert.equal(lineCost(kg, 16, 'oz'), Math.round(453.59237));
  assert.equal(lineCost({ price: 1000000, qty: 1, unit: 'g' as U }, 1, 'oz'), Math.round(28.349523125 * 1000000));
});
test('ماده‌ی خریداری‌شده با پوند و مصرف‌شده در دستور پخت با گرم (و برعکس)', () => {
  // ۵ پوند به قیمت ۵۰٬۰۰۰ ← مصرف ۲۰۰ گرم
  const bag = { price: 50000, qty: 5, unit: 'lb' as U };
  assert.equal(lineCost(bag, 200, 'g'), Math.round((50000 / (5 * 453.59237)) * 200)); assert.equal(lineCost(bag, 200, 'g'), 4409);
  assert.equal(lineCost(bag, 2, 'oz'), Math.round((50000 / (5 * 453.59237)) * 2 * 28.349523125));
  // ۲ کیلوگرم به قیمت ۸۰٬۰۰۰ ← مصرف ۱۰ اونس و ۱ پوند
  const kg2 = { price: 80000, qty: 2, unit: 'kg' as U }; assert.equal(lineCost(kg2, 10, 'oz'), Math.round((80000 / 2000) * 10 * 28.349523125)); assert.equal(lineCost(kg2, 1, 'lb'), Math.round((80000 / 2000) * 453.59237));
  // مقدار مصرفی کاملاً سازگار بین واحدها (تا ±۱ واحد پول گرد‌کردن)
  for (const [price, qty, unit] of [[123457, 3, 'lb'], [98765, 17, 'oz'], [250000, 1.5, 'kg'], [777, 450, 'g']] as [number, number, U][]) for (const q of [0.25, 1, 7.5, 123.4]) {
    const s = { price, qty, unit }; const inG = q * UNITS.lb.f; const a = lineCost(s, q, 'lb')!, b = lineCost(s, q * 16, 'oz')!, c = lineCost(s, inG, 'g')!, d = lineCost(s, inG / 1000, 'kg')!;
    assert.ok(Math.abs(a - b) <= 1 && Math.abs(a - c) <= 1 && Math.abs(a - d) <= 1, `${price}/${qty}${unit} q=${q}: ${a} ${b} ${c} ${d}`);
  }
});
test('سازگاری و ناسازگاری واحدها', () => {
  for (const a of ['kg', 'g', 'lb', 'oz'] as U[]) for (const b of ['kg', 'g', 'lb', 'oz'] as U[]) assert.ok(compatible(a, b), `${a}→${b}`);
  assert.deepEqual(compatibleUnits('lb'), ['kg', 'g', 'lb', 'oz']); assert.deepEqual(compatibleUnits('oz'), ['kg', 'g', 'lb', 'oz']);
  assert.deepEqual(compatibleUnits('L'), ['L', 'ml']); assert.deepEqual(compatibleUnits('pack'), ['pack', 'piece']); assert.deepEqual(compatibleUnits('piece'), ['piece']);
  for (const w of ['lb', 'oz'] as U[]) for (const o of ['L', 'ml', 'pack', 'piece'] as U[]) { assert.ok(!compatible(w, o) && !compatible(o, w), `${w}/${o}`); assert.equal(lineCost({ price: 100, qty: 1, unit: w }, 1, o), null); assert.equal(lineCost({ price: 100, qty: 1, unit: o }, 1, w), null); }
  assert.equal(unitRate({ price: 100, qty: 1, unit: 'lb' }, 'ml'), null);
});
test('واحد پایه‌ی «قیمت هر …»: kg/g ← گرم ، lb/oz ← اونس ، L/ml ← میلی‌لیتر ، بسته/عدد ← عدد', () => {
  assert.deepEqual((['kg', 'g', 'lb', 'oz', 'L', 'ml', 'pack', 'piece'] as U[]).map(baseUnit), ['g', 'g', 'oz', 'oz', 'ml', 'ml', 'piece', 'piece']);
  assert.ok(specComplete({ price: 1, qty: 1, unit: 'lb' }));
});
test('گرد‌کردن مبلغ صحیح مثل قبل (نتیجه همیشه عدد صحیح)', () => {
  for (let i = 1; i < 500; i += 7) for (const u of ['lb', 'oz', 'kg', 'g'] as U[]) { const v = lineCost({ price: 12345 + i, qty: 1.5, unit: u }, i / 3, 'oz')!; assert.ok(Number.isInteger(v)); }
});
test('تاریخچه‌ی قیمت ماده‌ی پوندی: سفارش قبل/بعد از تغییر قیمت', () => {
  const at = (h: number, m = 0) => new Date(2026, 5, 10, h, m).getTime();
  const hist = groupHistory([{ id: 1, item_type: 'ingredient', item_id: 1, price: 80000, qty: 1, unit: 'lb', pack_size: null, effective_at: at(9) }, { id: 2, item_type: 'ingredient', item_id: 1, price: 100000, qty: 1, unit: 'lb', pack_size: null, effective_at: at(14) }]);
  const recipe = [{ ingredient_id: 1, qty: 200, unit: 'g' as U }];
  assert.equal(productCostAt(recipe, hist, at(10)).cost, Math.round((80000 / 453.59237) * 200)); assert.equal(productCostAt(recipe, hist, at(14)).cost, Math.round((100000 / 453.59237) * 200));
  assert.equal(nextEffectiveAt([{ effective_at: at(14) }], at(9)), at(14) + 1);
  const ctx = ctxFromRows({ ps: [{ id: 1, name: 'x', sell_price: 1, cost_override: null, active: 1 }], items: [{ product_id: 1, ingredient_id: 1, qty: 200, unit: 'g' }], ings: [{ id: 1, price: 100000, qty: 1, unit: 'lb', pack_size: null }], histRows: [], extras: [] }, at(15));
  assert.equal(ctx.products[0].calc, roundTo((100000 / 453.59237) * 200, 6));                                         // بدون تاریخچه: از مشخصات فعلی ماده؛ هزینه‌ی واحد گرد نمی‌شود (دقت داخلی ۶ رقم)
});
test('داده‌های قدیمی متریک (kg/g/L/ml/بسته/عدد) دقیقاً مثل قبل محاسبه می‌شوند', () => {
  assert.equal(lineCost({ price: 500000, qty: 1, unit: 'kg' }, 18, 'g'), 9000); assert.equal(lineCost({ price: 60000, qty: 1, unit: 'L' }, 200, 'ml'), 12000);
  assert.equal(lineCost({ price: 200000, qty: 1, unit: 'pack', pack_size: 100 }, 2, 'piece'), 4000); assert.equal(lineCost({ price: 1000, qty: 1, unit: 'piece' }, 3, 'piece'), 3000);
});

import test from 'node:test'; import assert from 'node:assert/strict';
import { UNITS, U, compatible, compatibleUnits, lineCost, unitRate, costPerBase, specComplete } from '../src/lib/units';
import { priceAt, nextEffectiveAt, productCostAt, groupHistory, orderTotals, extraRateAt } from '../src/lib/pricing';
import { toJalali, toGregorian, jToTs, parseJ } from '../src/lib/jalali';

const H = (h: number) => new Date(2026, 5, 10, h, 0, 0).getTime();

test('تبدیل کیلوگرم به گرم و لیتر به میلی‌لیتر', () => {
  const coffee = { price: 500000, qty: 1, unit: 'kg' as U };
  assert.equal(costPerBase(coffee), 500);
  assert.equal(lineCost(coffee, 18, 'g'), 9000);
  assert.equal(lineCost(coffee, 0.5, 'kg'), 250000);
  const milk = { price: 60000, qty: 1, unit: 'L' as U };
  assert.equal(lineCost(milk, 200, 'ml'), 12000);
  assert.equal(lineCost(milk, 2, 'L'), 120000);
});
test('بسته ← عدد: ۲۰۰٬۰۰۰ ÷ ۱۰۰ = ۲٬۰۰۰ و ۲ عدد = ۴٬۰۰۰', () => {
  const cups = { price: 200000, qty: 1, unit: 'pack' as U, pack_size: 100 };
  assert.equal(unitRate(cups, 'piece'), 2000);
  assert.equal(costPerBase(cups), 2000);
  assert.equal(lineCost(cups, 2, 'piece'), 4000);
  assert.equal(lineCost(cups, 1, 'pack'), 200000);
});
test('بسته‌هایی با تعداد متفاوت و چند بسته خریداری‌شده', () => {
  assert.equal(unitRate({ price: 40000, qty: 1, unit: 'pack', pack_size: 200 }, 'piece'), 200);   // نی
  assert.equal(unitRate({ price: 25000, qty: 1, unit: 'pack', pack_size: 50 }, 'piece'), 500);    // درب
  assert.equal(unitRate({ price: 600000, qty: 3, unit: 'pack', pack_size: 100 }, 'piece'), 2000); // ۳ بسته ۱۰۰تایی
});
test('تغییر قیمت بسته یا تعداد داخل بسته، قیمت هر عدد را عوض می‌کند', () => {
  assert.equal(unitRate({ price: 300000, qty: 1, unit: 'pack', pack_size: 100 }, 'piece'), 3000);
  assert.equal(unitRate({ price: 200000, qty: 1, unit: 'pack', pack_size: 250 }, 'piece'), 800);
});
test('عدد مستقل است و زیرمجموعه ندارد', () => {
  assert.deepEqual(compatibleUnits('piece'), ['piece']);
  assert.deepEqual(compatibleUnits('pack'), ['pack', 'piece']);
  assert.deepEqual(compatibleUnits('kg'), ['kg', 'g', 'lb', 'oz']);
  assert.deepEqual(compatibleUnits('L'), ['L', 'ml']);
  assert.ok(!compatible('piece', 'pack'));
  assert.equal(lineCost({ price: 1000, qty: 1, unit: 'piece' }, 3, 'piece'), 3000);
  assert.equal(lineCost({ price: 1000, qty: 1, unit: 'piece' }, 1, 'pack'), null);
  assert.equal(lineCost({ price: 1000, qty: 1, unit: 'kg' }, 1, 'ml'), null);
});
test('بسته بدون «تعداد داخل بسته»: مقدار حدسی ساخته نمی‌شود', () => {
  const legacy = { price: 200000, qty: 1, unit: 'pack' as U, pack_size: null };
  assert.equal(unitRate(legacy, 'piece'), null);
  assert.equal(costPerBase(legacy), null);
  assert.equal(specComplete(legacy), false);
  assert.equal(lineCost(legacy, 2, 'pack'), 400000);   // استفاده v1 (بسته با بسته) همچنان درست حساب می‌شود
  assert.equal(specComplete({ ...legacy, pack_size: 100 }), true);
  assert.equal(specComplete({ ...legacy, pack_size: 0 }), false);
  assert.equal(specComplete({ ...legacy, pack_size: -5 }), false);
  assert.equal(specComplete({ ...legacy, pack_size: 2.5 }), false);
});
test('هم‌خوانی با فرمول نسخه 1.0.0 برای واحدهای کیلو/لیتر/عدد (نمونه‌های تصادفی)', () => {
  const v1 = (ing: any, qty: number, u: U) => Math.round((ing.price / (ing.qty * UNITS[ing.unit as U].f)) * qty * UNITS[u].f);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pairs: [U, U][] = [['kg', 'g'], ['kg', 'kg'], ['g', 'g'], ['L', 'ml'], ['ml', 'ml'], ['L', 'L'], ['piece', 'piece'], ['pack', 'pack']];
  let diff = 0;
  for (let i = 0; i < 20000; i++) {
    const [a, b] = pairs[i % pairs.length]; const ing = { price: Math.round(rnd() * 2e6), qty: Math.round(rnd() * 50) / 2 + 0.5, unit: a };
    const q = Math.round(rnd() * 5000) / 10; if (lineCost(ing, q, b) !== v1(ing, q, b)) diff++;
  }
  assert.equal(diff, 0, `اختلاف با v1: ${diff} از 20000`);
  console.log('   اختلاف گرد‌کردن با v1 (لبه‌ی .5 به‌خاطر ممیز شناور):', diff, 'از 20000');
});

test('تاریخچه قیمت: قبل و بعد از تغییر ساعت ۱۴', () => {
  const hist = groupHistory([
    { id: 1, item_type: 'ingredient', item_id: 1, price: 500000, qty: 1, unit: 'kg', pack_size: null, effective_at: H(8) },
    { id: 2, item_type: 'ingredient', item_id: 1, price: 600000, qty: 1, unit: 'kg', pack_size: null, effective_at: H(14) },
  ]);
  const recipe = [{ ingredient_id: 1, qty: 18, unit: 'g' as U }];
  assert.equal(productCostAt(recipe, hist, H(9), undefined).cost, 9000);
  assert.equal(productCostAt(recipe, hist, H(13), undefined).cost, 9000);
  assert.equal(productCostAt(recipe, hist, H(14), undefined).cost, 10800);   // دقیقاً لحظه‌ی تغییر: قیمت جدید
  assert.equal(productCostAt(recipe, hist, H(20), undefined).cost, 10800);
  assert.equal(productCostAt(recipe, hist, H(7), undefined).cost, 9000);     // قبل از اولین رکورد: قدیمی‌ترین
});
test('ویرایش سفارش قدیمی: روز ۱ قیمت ۵۰۰، روز ۳ قیمت ۶۰۰، ویرایش در روز ۵ ← همچنان ۵۰۰', () => {
  const D = (d: number) => new Date(2026, 5, d, 10).getTime();
  const hist = groupHistory([
    { id: 1, item_type: 'ingredient', item_id: 1, price: 500000, qty: 1, unit: 'kg', pack_size: null, effective_at: D(1) },
    { id: 2, item_type: 'ingredient', item_id: 1, price: 600000, qty: 1, unit: 'kg', pack_size: null, effective_at: D(3) },
  ]);
  const orderTs = D(1) + 3600e3;               // سفارش روز اول
  assert.equal(productCostAt([{ ingredient_id: 1, qty: 100, unit: 'g' }], hist, orderTs).cost, 50000);
  assert.equal(productCostAt([{ ingredient_id: 1, qty: 100, unit: 'g' }], hist, D(5)).cost, 60000);   // قیمت امروز فرق دارد
});
test('چند تغییر قیمت در یک روز (و حتی یک لحظه)', () => {
  const rows = [
    { id: 1, effective_at: H(8), price: 100 }, { id: 2, effective_at: H(10), price: 110 }, { id: 3, effective_at: H(10), price: 120 }, { id: 4, effective_at: H(16), price: 130 },
  ];
  assert.equal(priceAt(rows, H(9))!.price, 100);
  assert.equal(priceAt(rows, H(10))!.price, 120);   // دو رکورد هم‌زمان: آخری
  assert.equal(priceAt(rows, H(12))!.price, 120);
  assert.equal(priceAt(rows, H(23))!.price, 130);
  assert.equal(nextEffectiveAt(rows, H(9)), H(16) + 1);   // «اکنون» قبل از آخرین رکورد بود → بعد از آن
  assert.equal(nextEffectiveAt(rows, H(20)), H(20));
  assert.equal(nextEffectiveAt([], 5), 5);
});
test('مواد ناقص در هزینه محصول گزارش می‌شوند، نه حدس', () => {
  const hist = groupHistory([{ id: 1, item_type: 'ingredient', item_id: 9, price: 200000, qty: 1, unit: 'pack', pack_size: null, effective_at: 0 }]);
  const r = productCostAt([{ ingredient_id: 9, qty: 2, unit: 'piece' }], hist, 5);
  assert.equal(r.cost, 0); assert.deepEqual(r.missing, [9]);
});
test('تاریخچه مورد جانبی', () => {
  const hist = groupHistory([
    { id: 1, item_type: 'extra', item_id: 3, price: 200000, qty: 1, unit: 'pack', pack_size: 100, effective_at: H(8) },
    { id: 2, item_type: 'extra', item_id: 3, price: 300000, qty: 1, unit: 'pack', pack_size: 100, effective_at: H(14) },
  ]);
  assert.equal(extraRateAt(hist, 3, 'piece', H(9)), 2000);
  assert.equal(extraRateAt(hist, 3, 'piece', H(15)), 3000);
  assert.equal(extraRateAt(hist, 99, 'piece', H(15)), null);
});

test('تخفیف: ۰، ۲۰، ۵۰ و ۱۰۰ درصد و استقلال سفارش‌ها', () => {
  const items = [{ qty: 1, sell_price: 100000, unit_cost: 30000 }];
  const t = (pct: number, extras: { cost: number }[] = []) => orderTotals({ items, extras, discount_pct: pct });
  assert.deepEqual(t(0), { gross: 100000, discount_amt: 0, net: 100000, cost: 30000, profit: 70000, count: 1 });
  assert.equal(t(20).net, 80000); assert.equal(t(20).discount_amt, 20000); assert.equal(t(20).profit, 50000);
  assert.equal(t(50).net, 50000); assert.equal(t(50).profit, 20000);
  assert.equal(t(100).net, 0); assert.equal(t(100).cost, 30000); assert.equal(t(100).profit, -30000);   // هزینه همچنان کسر می‌شود
  const day = [t(50), t(20), t(100)]; assert.equal(day.reduce((s, x) => s + x.net, 0), 130000);
  assert.equal(day.reduce((s, x) => s + x.cost, 0), 90000);
});
test('تخفیف: گرد‌کردن مبلغ و اعتبارسنجی', () => {
  const o = orderTotals({ items: [{ qty: 3, sell_price: 33333, unit_cost: 0 }], extras: [], discount_pct: 15 });
  assert.equal(o.gross, 99999); assert.equal(o.discount_amt, 15000); assert.equal(o.net, 84999);   // 14999.85 → 15000
  for (const bad of [-1, 101, 20.5, NaN, '20' as any]) assert.throws(() => orderTotals({ items: [], extras: [], discount_pct: bad }));
});
test('هزینه موارد جانبی در هزینه سفارش (و تخفیف روی آن اثر ندارد)', () => {
  const o = orderTotals({ items: [{ qty: 1, sell_price: 100000, unit_cost: 30000 }], extras: [{ cost: 2000 }, { cost: 200 }, { cost: 500 }], discount_pct: 50 });
  assert.equal(o.cost, 32700); assert.equal(o.net, 50000); assert.equal(o.profit, 17300);
});

test('تاریخ جلالی ↔ میلادی (رفت‌وبرگشت روی ۴۰ سال)', () => {
  for (let t = new Date(2000, 0, 1, 12).getTime(); t < new Date(2040, 0, 1).getTime(); t += 86400e3 * 3) {
    const d = new Date(t); const j = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    assert.deepEqual(toGregorian(...j), [d.getFullYear(), d.getMonth() + 1, d.getDate()]);
  }
  assert.deepEqual(toGregorian(1405, 1, 1), [2026, 3, 21]);
  assert.deepEqual(parseJ('۱۴۰۵/۰۲/۰۳'), [1405, 2, 3]);
  assert.equal(jToTs('x/y/z'), null);
  assert.equal(new Date(jToTs('1405/01/01', 14, 30)!).getHours(), 14);
});

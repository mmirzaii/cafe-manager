// سناریوهای کامل مالی با دیتابیس واقعی SQLite و همان توابعی که صفحه‌ها صدا می‌زنند
import test from 'node:test'; import assert from 'node:assert/strict';
import { openDb, hasSqlite, upgradeAll } from './helpers';
import { ctxFromRows, productCostFor, CostCtx } from '../src/lib/ctx'; import { buildOrderStmts, buildItemSaveStmts, extraCost } from '../src/lib/orders';
import { extraRateAt } from '../src/lib/pricing'; import { AGG_SQL, PRODUCT_SQL } from '../src/lib/reports'; import { isoOfTs } from '../src/lib/dates'; import { Spec } from '../src/lib/units';
const skip = !(await hasSqlite());
const at = (day: number, h: number, m = 0) => new Date(2026, 5, day, h, m).getTime();

async function app() {
  const d = await openDb(); await upgradeAll(d);
  const ctx = async (ts = Date.now()): Promise<CostCtx> => ctxFromRows({ ps: await d.q('SELECT * FROM products WHERE active=1'), items: await d.q('SELECT * FROM recipe_items'), ings: await d.q('SELECT id,price,qty,unit,pack_size FROM ingredients'),
    histRows: await d.q('SELECT * FROM price_history ORDER BY effective_at,id'), extras: await d.q('SELECT * FROM extras WHERE active=1') }, ts);
  const saveItem = async (kind: 'ingredient' | 'extra', id: number | null, name: string, spec: Spec, now: number) => {
    const T = kind === 'ingredient' ? 'ingredients' : 'extras'; const old = id ? (await d.q(`SELECT * FROM ${T} WHERE id=?`, [id]))[0] : null;
    const h = id ? await d.q('SELECT effective_at FROM price_history WHERE item_type=? AND item_id=?', [kind, id]) : [];
    await d.tx(buildItemSaveStmts(kind, T, { id, name, spec }, old, h, now));
  };
  const addProduct = async (name: string, price: number, recipe: [number, number, string][]) => {
    await d.tx([{ statement: 'INSERT INTO products(name,sell_price) VALUES(?,?)', values: [name, price] }, ...recipe.map(r => ({ statement: 'INSERT INTO recipe_items(product_id,ingredient_id,qty,unit) VALUES((SELECT MAX(id) FROM products),?,?,?)', values: r }))]);
  };
  /** مثل صفحه فروش: هزینه‌ی هر محصول با قیمت لحظه‌ی سفارش */
  const placeOrder = async (ts: number, lines: [number, number][], pct = 0, extras: { extra_id: number; qty: number; unit: any }[] = [], id?: number) => {
    const c = await ctx(); const nid = id ?? (await d.q('SELECT COALESCE(MAX(id),0)+1 id FROM orders'))[0].id;
    const rows = c.products.map(p => ({ product_id: p.id, name: p.name, price: p.sell_price, cost: productCostFor(c, p, ts), qty: lines.find(l => l[0] === p.id)?.[1] ?? 0 }));
    const ex = extras.map(e => ({ extra_id: e.extra_id, name: 'x', qty: e.qty, unit: e.unit, rate: extraRateAt(c.hist, e.extra_id, e.unit, ts)! }));
    const r = buildOrderStmts({ id: nid, isNew: id === undefined, ts, pct, rows, extras: ex }); await d.tx(r.stmts); return { id: nid, ...r.totals };
  };
  return { d, ctx, saveItem, addProduct, placeOrder };
}
const COFFEE = (price: number): Spec => ({ price, qty: 1, unit: 'kg' });

test('سناریوی اصلی: قهوه ۵۰۰ هزار ساعت ۸، ۶۰۰ هزار ساعت ۱۴', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(10, 8));
  await addProduct('اسپرسو', 100000, [[1, 18, 'g']]);
  const before = await placeOrder(at(10, 9), [[1, 1]]); assert.equal(before.cost, 9000);
  await saveItem('ingredient', 1, 'قهوه', COFFEE(600000), at(10, 14));
  const after = await placeOrder(at(10, 15), [[1, 1]]); assert.equal(after.cost, 10800);
  const mid = await placeOrder(at(10, 13, 59), [[1, 1]]); assert.equal(mid.cost, 9000);            // ثبت دیرهنگام سفارشی مربوط به قبل از تغییر
  // سفارش قبلی دست نخورده
  assert.equal((await d.q('SELECT cost FROM orders WHERE id=?', [before.id]))[0].cost, 9000);
  assert.equal((await d.q('SELECT unit_cost FROM order_items WHERE order_id=?', [before.id]))[0].unit_cost, 9000);
  assert.equal((await d.q('SELECT COUNT(*) c FROM price_history WHERE item_id=1'))[0].c, 2);
  // ذخیره بدون تغییر قیمت، تاریخچه‌ی اضافه نمی‌سازد
  await saveItem('ingredient', 1, 'قهوه (جدید)', COFFEE(600000), at(10, 16)); assert.equal((await d.q('SELECT COUNT(*) c FROM price_history WHERE item_id=1'))[0].c, 2);
});
test('چند تغییر قیمت در یک روز، حتی در یک لحظه', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(10, 8)); await addProduct('اسپرسو', 100000, [[1, 100, 'g']]);
  for (const [p, h] of [[520000, 10], [540000, 12], [560000, 12], [580000, 18]] as const) await saveItem('ingredient', 1, 'قهوه', COFFEE(p), at(10, h));
  const cost = async (h: number) => (await placeOrder(at(10, h, 30), [[1, 1]])).cost;
  assert.deepEqual([await cost(9), await cost(10), await cost(12), await cost(17), await cost(19)], [50000, 52000, 56000, 56000, 58000]);
  const times = (await d.q('SELECT effective_at e FROM price_history WHERE item_id=1 ORDER BY id')).map((r: any) => r.e);
  assert.deepEqual([...times].sort((a, b) => a - b), times);                       // ترتیب زمانی حفظ شده
  assert.equal(new Set(times).size, times.length);                                 // دو تغییر هم‌زمان، زمان یکتا گرفتند
});
test('ویرایش سفارش روز اول بعد از تغییر قیمت در روز سوم: همچنان ۵۰۰ هزار', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder, ctx } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(1, 8)); await addProduct('اسپرسو', 100000, [[1, 100, 'g']]); await addProduct('لاته', 150000, [[1, 18, 'g']]);
  const o = await placeOrder(at(1, 10), [[1, 2]]); assert.equal(o.cost, 100000);
  await saveItem('ingredient', 1, 'قهوه', COFFEE(600000), at(3, 9));
  // روز پنجم: کاربر تعداد را عوض می‌کند (ردیف ثبت‌شده snapshot خودش را نگه می‌دارد) و محصول تازه‌ای به همان سفارش اضافه می‌کند
  const [it] = await d.q('SELECT * FROM order_items WHERE order_id=?', [o.id]); const c = await ctx(); const ts = at(1, 10);
  const lat = c.products.find(p => p.name === 'لاته')!;
  const rows = [{ product_id: it.product_id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: 5 }, { product_id: lat.id, name: lat.name, price: lat.sell_price, cost: productCostFor(c, lat, ts), qty: 1 }];
  const r = buildOrderStmts({ id: o.id, isNew: false, ts, pct: 0, rows, extras: [] }); await d.tx(r.stmts);
  const items = await d.q('SELECT product_name n, unit_cost u, qty FROM order_items WHERE order_id=? ORDER BY id', [o.id]);
  assert.deepEqual(items, [{ n: 'اسپرسو', u: 50000, qty: 5 }, { n: 'لاته', u: 9000, qty: 1 }]);    // لاته هم با قیمت روز اول (۵۰۰ هزار)، نه امروز (۶۰۰ هزار)
  assert.equal((await d.q('SELECT cost FROM orders WHERE id=?', [o.id]))[0].cost, 5 * 50000 + 9000);
  assert.equal((await d.q('SELECT COUNT(*) c FROM orders'))[0].c, 1);
});
test('لیوان یک‌بارمصرف: بسته ۱۰۰ عددی ۲۰۰٬۰۰۰ ← هر عدد ۲٬۰۰۰ ← ۲ عدد ۴٬۰۰۰', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(10, 8)); await addProduct('قهوه بیرون‌بر', 100000, [[1, 18, 'g']]);
  await saveItem('extra', null, 'لیوان', { price: 200000, qty: 1, unit: 'pack', pack_size: 100 }, at(10, 8));
  await saveItem('extra', null, 'نی', { price: 40000, qty: 1, unit: 'pack', pack_size: 200 }, at(10, 8));
  await saveItem('extra', null, 'درب', { price: 25000, qty: 1, unit: 'pack', pack_size: 50 }, at(10, 8));
  const o = await placeOrder(at(10, 9), [[1, 1]], 0, [{ extra_id: 1, qty: 2, unit: 'piece' }, { extra_id: 2, qty: 1, unit: 'piece' }, { extra_id: 3, qty: 1, unit: 'piece' }]);
  const ex = await d.q('SELECT extra_id e, qty, rate, cost FROM order_extras WHERE order_id=? ORDER BY id', [o.id]);
  assert.deepEqual(ex.map((x: any) => [x.rate, x.cost]), [[2000, 4000], [200, 200], [500, 500]]);
  assert.equal(o.cost, 9000 + 4000 + 200 + 500);
  // تغییر قیمت بسته لیوان ساعت ۱۴ و حذف نرم‌ لیوان: سفارش قبلی همان است
  await saveItem('extra', 1, 'لیوان', { price: 300000, qty: 1, unit: 'pack', pack_size: 100 }, at(10, 14));
  await d.tx([{ statement: 'UPDATE extras SET active=0 WHERE id=1' }]);
  assert.deepEqual(await d.q('SELECT cost FROM order_extras WHERE order_id=? AND extra_id=1', [o.id]), [{ cost: 4000 }]);
  const o2 = await placeOrder(at(10, 15), [[1, 1]], 0, [{ extra_id: 3, qty: 2, unit: 'piece' }]); assert.equal(o2.cost, 9000 + 1000);
  // تغییر تعداد داخل بسته ← قیمت هر عدد دوباره محاسبه می‌شود (برای سفارش‌های بعدی)
  await saveItem('extra', 2, 'نی', { price: 40000, qty: 1, unit: 'pack', pack_size: 100 }, at(10, 16));
  const o3 = await placeOrder(at(10, 17), [[1, 1]], 0, [{ extra_id: 2, qty: 1, unit: 'piece' }]); assert.equal(o3.cost, 9000 + 400);
  // سفارش ۱ هنوز با ۲۰۰ تومان برای نی
  assert.deepEqual(await d.q('SELECT cost FROM order_extras WHERE order_id=? AND extra_id=2', [o.id]), [{ cost: 200 }]);
});
test('تخفیف ۵۰٪ / ۲۰٪ / ۱۰۰٪ در یک روز: مستقل و گزارش درست', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(10, 8)); await addProduct('اسپرسو', 100000, [[1, 18, 'g']]);   // هزینه ۹٬۰۰۰
  const a = await placeOrder(at(10, 9), [[1, 1]], 50), b = await placeOrder(at(10, 10), [[1, 1]], 20), c = await placeOrder(at(10, 11), [[1, 1]], 100), z = await placeOrder(at(10, 12), [[1, 1]], 0);
  assert.deepEqual([a.net, b.net, c.net, z.net], [50000, 80000, 0, 100000]); assert.deepEqual([a.cost, b.cost, c.cost, z.cost], [9000, 9000, 9000, 9000]);
  const [row] = await d.q(AGG_SQL, [isoOfTs(at(10, 1)), isoOfTs(at(10, 23))]);
  assert.equal(row.n, 4); assert.equal(row.rev, 230000); assert.equal(row.cost, 36000); assert.equal(row.disc, 50000 + 20000 + 100000); assert.equal(row.rev - row.cost, 194000);
  const [p] = await d.q(PRODUCT_SQL, [isoOfTs(at(10, 1)), isoOfTs(at(10, 23))]); assert.equal(p.rev, 230000); assert.equal(p.profit, 230000 - 36000);
  // ویرایش تخفیف یک سفارش روی بقیه اثر ندارد
  await placeOrder(at(10, 9), [[1, 1]], 10, [], a.id); assert.equal((await d.q('SELECT net FROM orders WHERE id=?', [a.id]))[0].net, 90000);
  assert.equal((await d.q('SELECT net FROM orders WHERE id=?', [b.id]))[0].net, 80000);
  // تخفیف نامعتبر
  assert.throws(() => buildOrderStmts({ id: 99, isNew: true, ts: at(10, 9), pct: 101, rows: [], extras: [] }));
  assert.equal((await d.q('SELECT COUNT(*) c FROM orders WHERE id=99'))[0].c, 0);
});
test('ذخیره‌ی سفارش اتمیک است: خطا وسط کار، چیزی نمی‌نویسد', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder } = await app();
  await saveItem('ingredient', null, 'قهوه', COFFEE(500000), at(10, 8)); await addProduct('اسپرسو', 100000, [[1, 18, 'g']]);
  const o = await placeOrder(at(10, 9), [[1, 1]]);
  const r = buildOrderStmts({ id: o.id, isNew: false, ts: at(10, 9), pct: 0, rows: [{ product_id: 1, name: 'x', price: 1, cost: 1, qty: 3 }], extras: [] });
  r.stmts.push({ statement: 'INSERT INTO order_items(nonexistent_col) VALUES(1)' });
  await assert.rejects(d.tx(r.stmts));
  assert.deepEqual(await d.q('SELECT qty,sell_price FROM order_items WHERE order_id=?', [o.id]), [{ qty: 1, sell_price: 100000 }]);
  assert.equal(extraCost({ rate: 2000, qty: 2 }), 4000);
});

test('سناریوی نسخه 1.2.0: شیر ساعت ۹ ← ۸۰٬۰۰۰، ساعت ۱۴ ← ۱۰۰٬۰۰۰ (سفارش قبل/بعد/دقیقاً هم‌زمان، ویرایش، گزارش)', { skip }, async () => {
  const { d, saveItem, addProduct, placeOrder, ctx } = await app();
  await saveItem('ingredient', null, 'شیر', { price: 80000, qty: 1, unit: 'L' }, at(10, 9, 0)); await addProduct('لاته', 150000, [[1, 200, 'ml']]);     // هزینه: ۱۶٬۰۰۰ → ۲۰٬۰۰۰
  const o9 = await placeOrder(at(10, 9, 30), [[1, 2]]); assert.equal(o9.cost, 32000);
  await saveItem('ingredient', 1, 'شیر', { price: 100000, qty: 1, unit: 'L' }, at(10, 14, 0));
  const o1359 = await placeOrder(at(10, 13, 59), [[1, 1]]), o1400 = await placeOrder(at(10, 14, 0), [[1, 1]]), o15 = await placeOrder(at(10, 15, 0), [[1, 3]]);
  assert.deepEqual([o1359.cost, o1400.cost, o15.cost], [16000, 20000, 60000]);            // لحظه‌ی دقیق تغییر ← قیمت جدید
  // ویرایش سفارش ساعت ۹ در «فردا»: تعداد ۲ ← ۵ با قیمت زمان خود سفارش (۸۰٬۰۰۰)
  const [it] = await d.q('SELECT * FROM order_items WHERE order_id=?', [o9.id]); const c = await ctx();
  const r = buildOrderStmts({ id: o9.id, isNew: false, ts: at(10, 9, 30), pct: 0, rows: [{ product_id: it.product_id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: 5 }], extras: [] }); await d.tx(r.stmts);
  assert.equal((await d.q('SELECT cost FROM orders WHERE id=?', [o9.id]))[0].cost, 80000); assert.equal(c.products[0].calc, 20000);   // قیمت امروز ۲۰٬۰۰۰ است، ولی ویرایش با ۱۶٬۰۰۰ حساب شد
  // گزارش روز: هزینه‌ها از snapshot سفارش‌ها (نه قیمت امروز)؛ سود و حاشیه تاریخی
  const [row] = await d.q(AGG_SQL, [isoOfTs(at(10, 1)), isoOfTs(at(10, 23))]);
  assert.equal(row.cost, 80000 + 16000 + 20000 + 60000); assert.equal(row.rev, (5 + 1 + 1 + 3) * 150000); assert.equal(row.rev - row.cost, 1500000 - 176000);
  // تغییر قیمت دوباره‌ی امروز، سفارش‌های ثبت‌شده را عوض نمی‌کند
  await saveItem('ingredient', 1, 'شیر', { price: 500000, qty: 1, unit: 'L' }, at(10, 18, 0));
  const [row2] = await d.q(AGG_SQL, [isoOfTs(at(10, 1)), isoOfTs(at(10, 23))]); assert.equal(row2.cost, row.cost);
  const hist = await d.q("SELECT price FROM price_history WHERE item_type='ingredient' AND item_id=1 ORDER BY effective_at"); assert.deepEqual(hist.map((h: any) => h.price), [80000, 100000, 500000]);
});

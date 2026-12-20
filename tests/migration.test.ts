import test from 'node:test'; import assert from 'node:assert/strict';
import { openDb, hasSqlite, upgradeAll, freshV3 } from './helpers';
import { SCHEMA_V1 } from '../src/lib/schema';
import { buildMigration1to2 } from '../src/lib/migrate';
import { TABLES, normalizeBackup, parseBackupJson, buildBackupJson, buildBackupXlsx, parseBackupXlsx, validateTables, Tables } from '../src/lib/backup';
import { insertStmt } from '../src/lib/migrate';
import { jToTs } from '../src/lib/jalali'; import { jalaliStrToIso } from '../src/lib/dates';

const skip = !(await hasSqlite());
/** دیتابیس نسخه 1.0.0 با داده‌ی نمونه‌ی واقع‌گرایانه */
async function v1Db() {
  const d = await openDb(); await d.ddl(SCHEMA_V1.filter(s => !s.includes('meta')));
  await d.tx([
    ...[['قهوه', 500000, 1, 'kg'], ['شیر', 60000, 1, 'L'], ['لیوان', 200000, 1, 'pack'], ['شکر', 30000, 1, 'kg']].map(r => ({ statement: 'INSERT INTO ingredients(name,price,qty,unit) VALUES(?,?,?,?)', values: r })),
    { statement: 'INSERT INTO ingredients(name,price,qty,unit,active) VALUES(?,?,?,?,0)', values: ['حذف‌شده', 100, 1, 'kg'] },
    { statement: 'INSERT INTO products(name,sell_price,cost_override) VALUES(?,?,?)', values: ['اسپرسو', 100000, null] },
    { statement: 'INSERT INTO products(name,sell_price,cost_override) VALUES(?,?,?)', values: ['لاته', 150000, 40000] },
    ...[[1, 1, 18, 'g'], [2, 1, 18, 'g'], [2, 2, 200, 'ml'], [2, 3, 1, 'pack']].map(r => ({ statement: 'INSERT INTO recipe_items(product_id,ingredient_id,qty,unit) VALUES(?,?,?,?)', values: r })),
    { statement: "INSERT INTO sales(date) VALUES('1405/01/10')" }, { statement: "INSERT INTO sales(date) VALUES('1405/01/11')" }, { statement: "INSERT INTO sales(date) VALUES('1405/01/12')" },
    ...[[1, 1, 'اسپرسو', 100000, 9000, 12], [1, 2, 'لاته', 150000, 40000, 5], [2, 1, 'اسپرسو', 100000, 9000, 7], [2, 99, 'محصول حذف‌شده', 80000, 20000, 3]]
      .map(r => ({ statement: 'INSERT INTO sale_items(sale_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(?,?,?,?,?,?)', values: r })),   // روز ۳ بدون آیتم
    { statement: "INSERT INTO expenses(date,title,amount) VALUES('1405/01/10','اجاره',5000000)" },
  ]);
  return d;
}
const totals = async (q: any) => (await q(`SELECT date, SUM(qty) n, SUM(rev) rev, SUM(cost) cost FROM (
  SELECT o.day date, i.qty, i.qty*i.sell_price*(100-o.discount_pct)/100.0 rev, i.qty*i.unit_cost cost FROM orders o JOIN order_items i ON i.order_id=o.id) GROUP BY date ORDER BY date`));
const v1Totals = async (q: any) => (await q(`SELECT s.date, SUM(i.qty) n, SUM(i.qty*i.sell_price) rev, SUM(i.qty*i.unit_cost) cost FROM sales s JOIN sale_items i ON i.sale_id=s.id GROUP BY s.date ORDER BY s.date`));
const NOW = jToTs('1405/02/01', 9, 0)!;
const migrate = (d: any) => upgradeAll(d, NOW);                 // 1.0.0 → 1.1.0 → 1.2.0

test('Migration 1→2: اطلاعات 1.0.0 کامل حفظ می‌شود', { skip }, async () => {
  const d = await v1Db(); const before = { ing: await d.q('SELECT * FROM ingredients'), prod: await d.q('SELECT * FROM products'), rec: await d.q('SELECT * FROM recipe_items'), si: await d.q('SELECT * FROM sale_items'), s: await d.q('SELECT * FROM sales'), exp: await d.q('SELECT * FROM expenses'), t: await v1Totals(d.q) };
  await migrate(d);
  const after = { ing: await d.q('SELECT * FROM ingredients'), prod: await d.q('SELECT * FROM products'), rec: await d.q('SELECT * FROM recipe_items'), si: await d.q('SELECT * FROM sale_items'), s: await d.q('SELECT * FROM sales'), exp: await d.q('SELECT * FROM expenses') };
  // جدول‌های قدیمی بدون هیچ تغییر (ingredients فقط یک ستون pack_size با مقدار NULL اضافه دارد)
  assert.deepEqual(after.ing.map(({ pack_size, ...r }: any) => r), before.ing); assert.ok(after.ing.every((r: any) => r.pack_size === null));
  assert.deepEqual(after.prod, before.prod); assert.deepEqual(after.rec, before.rec); assert.deepEqual(after.si, before.si); assert.deepEqual(after.s, before.s); assert.deepEqual(after.exp, before.exp);
  // فروش‌های قدیمی همان اعداد قبلی را در مدل جدید می‌دهند
  const t2 = await totals(d.q); assert.equal(t2.length, 2);
  before.t.forEach((r: any, i: number) => { assert.equal(t2[i].date, jalaliStrToIso(r.date)); assert.equal(t2[i].n, r.n); assert.equal(t2[i].rev, r.rev); assert.equal(t2[i].cost, r.cost); });
  const orders = await d.q('SELECT * FROM orders ORDER BY id'); assert.equal(orders.length, 2);   // روز بدون آیتم سفارش نمی‌سازد
  assert.ok(orders.every((o: any) => o.legacy === 1 && o.discount_pct === 0 && o.discount_amt === 0 && o.net === o.gross));
  assert.equal(orders[0].gross, 12 * 100000 + 5 * 150000); assert.equal(orders[0].cost, 12 * 9000 + 5 * 40000);
  assert.equal(new Date(orders[0].ts).getHours(), 12);
  assert.equal((await d.q('SELECT * FROM price_history')).length, 5);   // یک رکورد برای هر ماده (حتی غیرفعال)
  assert.deepEqual(await d.q("SELECT value FROM meta WHERE key='schema_version'"), [{ value: '3' }]);
});
test('Migration روی دیتابیس خالی (نصب تازه) بدون خطا', { skip }, async () => {
  const d = await openDb(); await d.ddl(SCHEMA_V1); await migrate(d);
  assert.equal((await d.q('SELECT COUNT(*) c FROM orders'))[0].c, 0);
});
test('Migration قطع‌شده و اجرای دوباره: داده دوبل نمی‌شود', { skip }, async () => {
  const d = await v1Db(); await d.ddl(SCHEMA_V1); const m1 = await buildMigration1to2(d.q, NOW); await d.ddl(m1.ddl);   // فقط مرحله DDL انجام شد، سپس برنامه بسته شد
  assert.deepEqual(await d.q("SELECT 1 FROM meta WHERE key='schema_version'"), []);
  await migrate(d); await migrate(d);                                                           // دو بار دیگر
  assert.equal((await d.q('SELECT COUNT(*) c FROM price_history'))[0].c, 5); assert.equal((await d.q('SELECT COUNT(*) c FROM orders'))[0].c, 2);
  assert.equal((await d.q('SELECT COUNT(*) c FROM order_items'))[0].c, 4);
});
test('تراکنش ناموفق هیچ اثری نمی‌گذارد (rollback)', { skip }, async () => {
  const d = await v1Db(); const before = await d.q('SELECT * FROM ingredients');
  await assert.rejects(d.tx([{ statement: 'DELETE FROM ingredients' }, { statement: 'INSERT INTO ingredients(id,name) VALUES(1,?)', values: ['x'] }]));
  assert.deepEqual(await d.q('SELECT * FROM ingredients'), before);
});

// ---- Backup/Restore ----
const v1Json = async (d: any) => { const tables: any = {}; for (const t of ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items', 'expenses']) tables[t] = await d.q(`SELECT * FROM ${t}`); return JSON.stringify({ app: 'cafe-manager', version: 1, exportedAt: '2026-05-01T08:00:00.000Z', tables }); };
const readAll = async (q: any) => { const t: Tables = {}; for (const x of TABLES) t[x.name] = await q(`SELECT * FROM ${x.name} ORDER BY id`); return t; };
const freshV2 = freshV3;
async function restore(d: any, tables: Tables) { const set: any[] = []; for (const t of [...TABLES].reverse()) set.push({ statement: `DELETE FROM ${t.name}` }); for (const t of TABLES) for (const r of tables[t.name]) set.push(insertStmt(t.name, r)); await d.tx(set); }

test('بازیابی JSON نسخه 1.0.0 در نسخه 1.1.0: گزارش‌ها دقیقاً مثل قبل', { skip }, async () => {
  const src = await v1Db(); const text = await v1Json(src); const t1 = await v1Totals(src.q);
  const { tables, sourceVersion } = parseBackupJson(text); assert.equal(sourceVersion, 1);
  const dst = await freshV2(); await restore(dst, tables);
  const t2 = await totals(dst.q); t1.forEach((r: any, i: number) => { assert.equal(t2[i].rev, r.rev); assert.equal(t2[i].cost, r.cost); assert.equal(t2[i].n, r.n); });
  assert.equal((await dst.q('SELECT COUNT(*) c FROM ingredients'))[0].c, 5); assert.equal((await dst.q('SELECT COUNT(*) c FROM expenses'))[0].c, 1);
  assert.equal((await dst.q('SELECT COUNT(*) c FROM price_history'))[0].c, 5);
  assert.equal((await dst.q("SELECT name FROM products WHERE cost_override=40000"))[0].name, 'لاته');
});
test('JSON نسخه 2: خروجی ← بازیابی ← خروجی، بدون هیچ تغییر', { skip }, async () => {
  const a = await v1Db(); await migrate(a);
  // یک سفارش جدید با تخفیف و مورد جانبی
  await a.tx([{ statement: "INSERT INTO extras(name,price,qty,unit,pack_size) VALUES('لیوان یک‌بارمصرف',200000,1,'pack',100)" },
    { statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('extra',1,200000,1,'pack',100,5)" },
    { statement: "INSERT INTO orders(id,ts,date,day,discount_pct,gross,discount_amt,net,cost,legacy) VALUES(100,?,'1405/02/01','2026-04-21',20,100000,20000,80000,11000,0)", values: [NOW] },
    { statement: "INSERT INTO order_items(order_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(100,1,'اسپرسو',100000,9000,1)" },
    { statement: "INSERT INTO order_extras(order_id,extra_id,extra_name,qty,unit,rate,cost) VALUES(100,1,'لیوان یک‌بارمصرف',1,'piece',2000,2000)" }]);
  const json1 = buildBackupJson(await readAll(a.q), new Date('2026-05-02T00:00:00Z'));
  const { tables, sourceVersion } = parseBackupJson(json1); assert.equal(sourceVersion, 4);
  const b = await freshV2(); await restore(b, tables);
  assert.equal(buildBackupJson(await readAll(b.q), new Date('2026-05-02T00:00:00Z')), json1);
  assert.deepEqual(JSON.parse(json1).version, 4); assert.equal(JSON.parse(json1).appVersion, '1.2.1');
});
test('Excel: خروجی ← بازیابی ← یکسان با JSON', { skip }, async () => {
  const a = await v1Db(); await migrate(a);
  await a.tx([{ statement: "INSERT INTO extras(name,price,qty,unit,pack_size) VALUES('نی & درب <ویژه> \"خاص\"',40000,1,'pack',200)" },
    { statement: "INSERT INTO orders(id,ts,date,day,discount_pct,gross,discount_amt,net,cost,legacy) VALUES(100,?,'1405/02/01','2026-04-21',100,100000,100000,0,9000,0)", values: [NOW] },
    { statement: "INSERT INTO order_items(order_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(100,1,'اسپرسو',100000,9000,1)" }]);
  const tables = await readAll(a.q); const xlsx = await buildBackupXlsx(tables, new Date('2026-05-02T00:00:00Z'));
  const r = await parseBackupXlsx(xlsx); assert.equal(r.sourceVersion, 4);
  assert.equal(JSON.stringify(r.tables), JSON.stringify(validateTables(tables)));
  assert.equal(r.tables.extras[0].name, 'نی & درب <ویژه> "خاص"');
  const b = await freshV2(); await restore(b, r.tables);
  assert.equal(buildBackupJson(await readAll(b.q), new Date(0)), buildBackupJson(await readAll(a.q), new Date(0)));
});

const good = async () => { const a = await v1Db(); await migrate(a); return JSON.parse(buildBackupJson(await readAll(a.q))); };
const rejects = (obj: any, re: RegExp) => assert.throws(() => normalizeBackup(obj), re);
test('فایل نامعتبر/خراب رد می‌شود (اعتبارسنجی قبل از هر تغییر)', { skip }, async () => {
  assert.throws(() => parseBackupJson('{not json'), /backup.err.badJson/);
  assert.throws(() => parseBackupJson(''), /backup.err.badJson/);
  assert.throws(() => parseBackupJson('[]'), /backup.err.notValid/);
  rejects({ app: 'other', version: 2, tables: {} }, /backup.err.notValid/);
  rejects({ app: 'cafe-manager', version: 5, tables: {} }, /backup.err.newer/);
  rejects({ app: 'cafe-manager', version: 0, tables: {} }, /backup.err.unsupportedVersion/);
  rejects({ app: 'cafe-manager', version: 1, tables: { ingredients: [] } }, /backup.err.v1Missing/);
  const g = async () => await good();
  let x = await g(); delete x.tables.orders; rejects(x, /backup.err.noTable/);
  x = await g(); x.tables.ingredients[0].qty = 0; rejects(x, /backup.err.qtyPositive/);
  x = await g(); x.tables.ingredients[0].unit = 'gal'; rejects(x, /backup.err.unit/);   // «oz» از 1.2.1 واحد معتبر است
  x = await g(); x.tables.ingredients[2].pack_size = -3; rejects(x, /backup.err.packSize/);
  x = await g(); x.tables.ingredients[2].pack_size = 0; rejects(x, /backup.err.packSize/);
  x = await g(); x.tables.ingredients[2].pack_size = 12.5; rejects(x, /backup.err.notInteger/);
  x = await g(); x.tables.ingredients[0].pack_size = 10; rejects(x, /backup.err.packSizeOnlyPack/);
  x = await g(); x.tables.ingredients[0].price = 'abc'; rejects(x, /backup.err.notNumber/);
  x = await g(); x.tables.ingredients[1].id = x.tables.ingredients[0].id; rejects(x, /backup.err.dupId/);
  x = await g(); x.tables.orders[0].discount_pct = 101; rejects(x, /backup.err.orderPct/);
  x = await g(); x.tables.orders[0].discount_pct = 12.5; rejects(x, /backup.err.notInteger/);
  x = await g(); x.tables.orders[0].net += 1; rejects(x, /backup.err.orderTotals/);
  x = await g(); x.tables.order_items[0].qty += 1; rejects(x, /backup.err.orderTotals/);
  x = await g(); x.tables.order_items[0].order_id = 9999; rejects(x, /backup.err.itemOrder/);
  x = await g(); x.tables.recipe_items[0].ingredient_id = 9999; rejects(x, /backup.err.recipeIngredient/);
  x = await g(); x.tables.price_history[0].item_id = 9999; rejects(x, /backup.err.histRef/);
  x = await g(); x.tables.recipe_items[0].unit = 'piece'; rejects(x, /backup.err.recipeUnit/);
  x = await g(); x.tables.orders[0].date = 'x'; rejects(x, /backup.err.orderDayMismatch/); x = await g(); x.tables.orders[0].day = '2026-02-30'; rejects(x, /backup.err.orderTime/);
  x = await g(); x.tables.products = 'oops'; rejects(x, /backup.err.tableInvalid/);
  await assert.rejects(parseBackupXlsx(new Uint8Array([1, 2, 3, 4])), /backup.err.excelInvalid/);
  const xl = await buildBackupXlsx(await readAll((await v1Db()).q.bind(null)).catch(() => ({} as any)) as any).catch(() => null); void xl;
});
test('بازیابی فایل خراب، داده‌ی فعلی را تغییر نمی‌دهد', { skip }, async () => {
  const d = await v1Db(); await migrate(d); const before = JSON.stringify(await readAll(d.q));
  const bad = await good(); bad.tables.orders[0].net += 7;
  assert.throws(() => normalizeBackup(bad));                               // مرحله‌ی اعتبارسنجی؛ هرگز به دیتابیس نمی‌رسد
  const okTables = normalizeBackup(await good()).tables;                    // فایل معتبر ولی با خطای وسط درج (شبیه‌سازی خرابی)
  const poisoned = { ...okTables, orders: [...okTables.orders, { ...okTables.orders[0] }] };   // id تکراری در سطح SQL
  await assert.rejects(restore(d, poisoned));
  assert.equal(JSON.stringify(await readAll(d.q)), before);                 // همه‌چیز سر جایش (rollback)
});

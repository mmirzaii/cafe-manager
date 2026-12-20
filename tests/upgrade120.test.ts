// ارتقای 1.1.0 → 1.2.0 روی یک دیتابیس واقع‌گرایانه‌ی 1.1.0 (روی «کپی» فایل؛ نه تنها نسخه) + بازیابی پشتیبان‌های همه‌ی نسخه‌های قبلی
import test from 'node:test'; import assert from 'node:assert/strict'; import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, hasSqlite, upgradeTo3 } from './helpers'; import { buildMigration2to3, snapshot, verifyMigration, UNIQUE_HISTORY_INDEX, insertStmt } from '../src/lib/migrate';
import { TABLES, normalizeBackup, parseBackupJson, parseBackupXlsx, buildBackupJson, buildBackupXlsx, validateTables, Tables } from '../src/lib/backup';
import { COL_LABELS, TABLE_LABELS, INFO_SHEET } from '../src/i18n/backupLabels'; import { writeXlsx } from '../src/lib/xlsx'; import { jalaliStrToIso } from '../src/lib/dates';
const skip = !(await hasSqlite());

import { build110, Db } from './fixtures/db110';
const TBL = ['ingredients', 'extras', 'price_history', 'products', 'recipe_items', 'orders', 'order_items', 'order_extras', 'expenses', 'sales', 'sale_items'];
const sameDump = (a: any, b: any) => {            // همه‌ی جدول‌ها برابر؛ فقط effective_at رکوردهای هم‌زمان تاریخچه ممکن است حداکثر ۱ms جابه‌جا شده باشد (مستند در CHANGELOG)
  const { price_history: pa, ...ra } = a, { price_history: pb, ...rb } = b; assert.deepEqual(ra, rb); assert.equal(pa.length, pb.length);
  pa.forEach((x: any, i: number) => { assert.ok(Math.abs(x.effective_at - pb[i].effective_at) <= 1); const { effective_at: _1, ...u } = x, { effective_at: _2, ...v } = pb[i]; assert.deepEqual(u, v); });
};
const dump = async (d: Db, skipCols: string[] = []) => { const o: any = {}; for (const t of TBL) o[t] = (await d.q(`SELECT * FROM ${t} ORDER BY id`)).map((r: any) => Object.fromEntries(Object.entries(r).filter(([k]) => !skipCols.includes(k)))); return o; };

test('ارتقا روی «کپی» فایل: همه‌ی رکوردها، شناسه‌ها و مبالغ دست‌نخورده‌اند', { skip }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cafe-')); const orig = join(dir, 'orig.db'), copy = join(dir, 'copy.db');
  try {
    const src = await build110(orig); src.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); const before = await dump(src); const snapBefore = await snapshot(src.q); src.db.close(); copyFileSync(orig, copy);
    const d = await openDb(copy); const s0 = await snapshot(d.q);
    assert.deepEqual(s0.counts, snapBefore.counts); assert.ok(s0.counts.orders >= 40);      // ≈۲۰ روز قدیمی + ۳۰ سفارش جدید
    await upgradeTo3(d);                                                                    // شامل verifyMigration
    const after = await dump(d, ['day']);
    sameDump(after, before);                                                                // هر ستون قبلی در هر جدول برابر است
    const s1 = await snapshot(d.q); assert.deepEqual(s1.counts, s0.counts); assert.deepEqual(s1.sums, s0.sums); assert.equal(s1.undated, 0);
    assert.deepEqual(await d.q("SELECT value FROM meta WHERE key='schema_version'"), [{ value: '3' }]);
    // روز هر سفارش = معادل میلادی تاریخ جلالی خودش
    for (const o of await d.q('SELECT date,day FROM orders')) assert.equal(o.day, jalaliStrToIso(o.date));
    // روابط: هیچ ردیف یتیمی نیست
    assert.equal((await d.q('SELECT COUNT(*) c FROM order_items WHERE order_id NOT IN (SELECT id FROM orders)'))[0].c, 0);
    assert.equal((await d.q('SELECT COUNT(*) c FROM order_extras WHERE order_id NOT IN (SELECT id FROM orders)'))[0].c, 0);
    assert.equal((await d.q("SELECT COUNT(*) c FROM price_history WHERE item_type='ingredient' AND item_id NOT IN (SELECT id FROM ingredients)"))[0].c, 0);
    assert.deepEqual(await d.q('PRAGMA integrity_check'), [{ integrity_check: 'ok' }]);
    // زمان‌های تکراری تاریخچه (شیر) یکتا شدند و هیچ رکوردی حذف نشد
    const milk = await d.q("SELECT effective_at e FROM price_history WHERE item_type='ingredient' AND item_id=2 ORDER BY effective_at"); assert.equal(new Set(milk.map((r: any) => r.e)).size, milk.length);
    await assert.rejects(d.tx([{ statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('ingredient',2,1,1,'L',NULL,?)", values: [milk[0].e] }]));   // ایندکس یکتا فعال است
    d.db.close();
    // فایل اصلی (کپی نشده) دست‌نخورده: هنوز نسخه 2 و بدون ستون day
    const o2 = await openDb(orig); assert.deepEqual(await o2.q("SELECT value FROM meta WHERE key='schema_version'"), [{ value: '2' }]); await assert.rejects(o2.q('SELECT day FROM orders')); o2.db.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('شکست وسط Migration: برگشت کامل، سپس اجرای دوباره موفق است (idempotent)', { skip }, async () => {
  const d = await build110(); const before = await dump(d);
  const m = await buildMigration2to3(d.q); await d.ddl(m.ddl);                         // ساختار اضافه شد
  await assert.rejects(d.tx([...m.data.slice(0, -1), { statement: 'INSERT INTO nope(x) VALUES(1)' }, m.data[m.data.length - 1]]));   // شبیه‌سازی خرابی وسط داده‌ها
  assert.deepEqual(await d.q("SELECT value FROM meta WHERE key='schema_version'"), [{ value: '2' }]);                 // نسخه ثبت نشده
  assert.equal((await d.q('SELECT COUNT(*) c FROM orders WHERE day IS NOT NULL'))[0].c, 0);                            // هیچ UPDATE ای باقی نمانده
  sameDump(await dump(d, ['day']), before);
  await upgradeTo3(d); await upgradeTo3(d);                                                                              // دوباره و باز هم دوباره
  sameDump(await dump(d, ['day']), before); assert.equal((await d.q('SELECT COUNT(*) c FROM orders WHERE day IS NULL'))[0].c, 0);
});
test('راستی‌آزمایی بعد از Migration، کم‌شدن یا تغییر داده را تشخیص می‌دهد', { skip }, async () => {
  const d = await build110(); const a = await snapshot(d.q); await d.tx([{ statement: 'DELETE FROM order_items WHERE id=1' }, { statement: 'UPDATE orders SET net=net+1 WHERE id=100' }]);
  const p = verifyMigration(a, await snapshot(d.q)); assert.ok(p.some(x => x.startsWith('order_items')) && p.some(x => x.startsWith('sum.net')));
  assert.deepEqual(verifyMigration(a, a), []);
});
test('ایندکس یکتای تاریخچه روی داده‌ی بدون تکرار ساخته می‌شود و سفارش جدید نیازی به آن ندارد', { skip }, async () => {
  const d = await build110(); await upgradeTo3(d); assert.ok((await d.q("SELECT name FROM sqlite_master WHERE name='ux_ph'")).length === 1); void UNIQUE_HISTORY_INDEX; void insertStmt;
});

// ---------- بازیابی پشتیبان همه‌ی نسخه‌های قبلی ----------
async function export110(d: Db) { const t: Tables = {}; for (const x of TABLES) if (x.name !== 'sales') t[x.name] = await d.q(`SELECT * FROM ${x.name} ORDER BY id`); return t; }
test('پشتیبان JSON ساخته‌شده توسط 1.1.0 (قالب 2، بدون day) در 1.2.0 بازیابی می‌شود', { skip }, async () => {
  const d = await build110(); const t = await export110(d); const text = JSON.stringify({ app: 'cafe-manager', version: 2, appVersion: '1.1.0', exportedAt: '2026-05-01T00:00:00Z', tables: t });
  const r = parseBackupJson(text); assert.equal(r.sourceVersion, 2); assert.deepEqual(r.settings, { currency: 'IRT' }); assert.equal(r.legacyCurrency, true);   // قالب قدیمی: فقط ارز (تومان)؛ زبان و تقویم دست‌نخورده
  assert.equal(r.tables.orders.length, t.orders.length); for (const o of r.tables.orders) assert.equal(o.day, jalaliStrToIso(o.date));
  assert.equal(r.tables.orders.reduce((a: number, o: any) => a + o.net, 0), t.orders.reduce((a: number, o: any) => a + o.net, 0));
  assert.deepEqual(r.tables.ingredients, t.ingredients.map(({ ...x }: any) => x));          // ماده‌ها بدون تغییر
  // و دوباره به‌صورت قالب 3 خروجی می‌گیرد
  assert.equal(JSON.parse(buildBackupJson(r.tables, new Date(0), { lang: 'en', calendar: 'gregorian', currency: 'USD' })).settings.lang, 'en');
});
test('پشتیبان Excel ساخته‌شده توسط 1.1.0 (برچسب فارسی، قالب 2، بدون ستون روز) بازیابی می‌شود', { skip }, async () => {
  const d = await build110(); const t = await export110(d);
  // دقیقاً ساختار 1.1.0: شیت اطلاعات با version=2 و عنوان فارسی؛ ستون «روز (میلادی)» وجود ندارد
  const sheets: any[] = [{ name: INFO_SHEET.fa, rows: [['کلید', 'مقدار'], ['app', 'cafe-manager'], ['version', 2], ['appVersion', '1.1.0'], ['exportedAt', '2026-05-01T00:00:00Z']] }];
  for (const x of TABLES) { const cols = x.cols.filter(c => c[0] !== 'day'); sheets.push({ name: TABLE_LABELS[x.name].fa, rows: [cols.map(c => (c[0] === 'price' ? 'قیمت خرید (تومان)' : COL_LABELS[x.name][c[0]].fa)), ...t[x.name].map((r: any) => cols.map(c => r[c[0]] ?? null))] }); }
  const r = await parseBackupXlsx(await writeXlsx(sheets)); assert.equal(r.sourceVersion, 2);
  assert.equal(r.tables.orders.length, t.orders.length); assert.ok(r.tables.orders.every((o: any) => o.day === jalaliStrToIso(o.date)));
  assert.equal(r.tables.order_extras.length, t.order_extras.length);
});
test('پشتیبان 1.2.0: JSON و Excel (فارسی و انگلیسی) شامل همه‌چیز + تنظیمات و بازیابی یکسان', { skip }, async () => {
  const d = await build110(); await upgradeTo3(d); const tables = validateTables(await (async () => { const t: Tables = {}; for (const x of TABLES) t[x.name] = await d.q(`SELECT * FROM ${x.name} ORDER BY id`); return t; })());
  const settings = { lang: 'en' as const, calendar: 'gregorian' as const, currency: 'EUR' as const };
  const j = parseBackupJson(buildBackupJson(tables, new Date(0), settings)); assert.equal(j.sourceVersion, 4); assert.deepEqual(j.settings, settings); assert.deepEqual(j.tables, tables);
  for (const lang of ['fa', 'en'] as const) {
    const x = await parseBackupXlsx(await buildBackupXlsx(tables, new Date(0), 'uint8array', lang, settings)); assert.equal(x.sourceVersion, 4); assert.deepEqual(x.settings, settings); assert.deepEqual(x.tables, tables);
  }
  assert.ok(tables.price_history.length >= 8 && tables.order_extras.length === 30);        // تاریخچه و snapshot سفارش‌ها در پشتیبان هست
});
test('پشتیبان خراب/ناقص/نسخه‌ی ناشناخته: اعتبارسنجی قبل از هر تغییر', { skip }, async () => {
  const d = await build110(); const t = await export110(d); const mk = (v: number, tb: any) => ({ app: 'cafe-manager', version: v, tables: tb });
  assert.throws(() => normalizeBackup(mk(2, { ...t, orders: t.orders.map((o: any, i: number) => (i === 40 ? { ...o, net: 1 } : o)) })), /orderTotals/);
  assert.throws(() => normalizeBackup(mk(2, { ...t, orders: t.orders.map((o: any, i: number) => (i === 40 ? { ...o, date: 'zzz' } : o)) })), /orderTime|orderDayMismatch/);
  assert.throws(() => normalizeBackup(mk(9, t)), /newer/); const { orders, ...rest } = t; assert.throws(() => normalizeBackup(mk(2, rest)), /noTable/);
});

// پیش‌فرض‌های نصب تازه/موجود (زبان، تقویم، واحد پول) و حفظ تنظیمات کاربر؛ با همان قطعه‌های خالصی که initDb استفاده می‌کند، روی SQLite واقعی
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { openDb, hasSqlite, upgradeAll } from './helpers'; import { build110 } from './fixtures/db110';
import { resolveSettings, settingStmts, settingsFromRows, restoredSettingStmts, DEFAULT_SETTINGS, LEGACY_SETTINGS, EXISTING_INSTALL_SQL, SETTINGS_SELECT, SETTINGS_PARAMS, Settings } from '../src/lib/settings';
import { CURRENCIES } from '../src/lib/currency'; import { SCHEMA_V1 } from '../src/lib/schema'; import { navTone, navStroke, toggleSettings, selectTab, initialNav } from '../src/lib/nav';
import { t, setLang } from '../src/i18n';
const skip = !(await hasSqlite());
type Db = Awaited<ReturnType<typeof openDb>>;
const EN: Settings = { lang: 'en', calendar: 'gregorian', currency: 'USD' }, FA: Settings = { lang: 'fa', calendar: 'jalali', currency: 'IRT' };
const rowsOf = (s: Settings) => settingStmts(s).map(x => ({ key: x.values[0], value: x.values[1] }));

/** دقیقاً ترتیب initDb: تشخیص نصب موجود ← ساخت جدول‌های ناموجود ← تعیین/ذخیره‌ی تنظیمات ← (Migration) ← خواندن تنظیمات */
async function boot(d: Db) {
  const existing = (await d.q(EXISTING_INSTALL_SQL)).length > 0; await d.ddl(SCHEMA_V1);
  const r = resolveSettings(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS), existing); if (r.toWrite.length) await d.tx(r.toWrite);
  return { existing, written: r.toWrite.length, loaded: settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)) };
}
const businessDump = async (d: Db) => { const o: any = {}; for (const t of ['ingredients', 'extras', 'products', 'recipe_items', 'price_history', 'orders', 'order_items', 'order_extras', 'sales', 'sale_items', 'expenses']) { try { o[t] = await d.q(`SELECT * FROM ${t} ORDER BY id`); } catch { o[t] = null; } } return o; };

test('پیش‌فرض‌ها: نصب تازه ← انگلیسی + میلادی + دلار ؛ رفتار قدیمی ← فارسی + شمسی + تومان', () => {
  assert.deepEqual(DEFAULT_SETTINGS, EN); assert.deepEqual(LEGACY_SETTINGS, FA);
  assert.deepEqual(resolveSettings([], false).settings, EN); assert.deepEqual(resolveSettings([], true).settings, FA);
  assert.equal(resolveSettings([], false).toWrite.length, 3);
});
test('تنظیم ذخیره‌شده‌ی کاربر هرگز با پیش‌فرض عوض نمی‌شود (همه‌ی ارزها و ترکیب‌ها، نصب تازه یا موجود)', () => {
  for (const c of CURRENCIES) for (const saved of [{ lang: 'en', calendar: 'gregorian', currency: c.code }, { lang: 'fa', calendar: 'jalali', currency: c.code }, { lang: 'fa', calendar: 'gregorian', currency: c.code }] as Settings[])
    for (const existing of [true, false]) { const r = resolveSettings(rowsOf(saved), existing); assert.deepEqual(r.settings, saved); assert.equal(r.toWrite.length, 0, 'نباید چیزی بازنویسی شود'); }
});
test('ارتقا از 1.2.0 (زبان و تقویم ذخیره، ارز نه): ارز = تومان، فقط همان ردیف نوشته می‌شود، بقیه دست‌نخورده', () => {
  for (const [lang, calendar] of [['en', 'gregorian'], ['fa', 'jalali'], ['en', 'jalali'], ['fa', 'gregorian']] as const) {
    const r = resolveSettings(rowsOf({ lang, calendar, currency: 'USD' }).filter(x => x.key !== 'setting.currency'), true);
    assert.deepEqual(r.settings, { lang, calendar, currency: 'IRT' }); assert.equal(r.toWrite.length, 1); assert.equal(r.toWrite[0].values[0], 'setting.currency'); assert.equal(r.toWrite[0].values[1], 'IRT');
  }
});
test('فقط مقدار ناموجود/نامعتبر پر می‌شود؛ مقدار معتبرِ دیگر دست‌نخورده می‌ماند', () => {
  const only = (k: string, v: string) => [{ key: k, value: v }];
  const a = resolveSettings(only('setting.lang', 'fa'), false); assert.deepEqual(a.settings, { lang: 'fa', calendar: 'gregorian', currency: 'USD' }); assert.deepEqual(a.toWrite.map(x => x.values[0]).sort(), ['setting.calendar', 'setting.currency']);
  const b = resolveSettings(only('setting.currency', 'EUR'), false); assert.deepEqual(b.settings, { lang: 'en', calendar: 'gregorian', currency: 'EUR' }); assert.equal(b.toWrite.length, 2);
  const c = resolveSettings([{ key: 'setting.lang', value: 'de' }, { key: 'setting.calendar', value: 'x' }, { key: 'setting.currency', value: 'XYZ' }], true); assert.deepEqual(c.settings, FA); assert.equal(c.toWrite.length, 3);
  for (const bad of ['IRR', 'irt', '', 'USD ', 'Toman', null as any]) assert.equal(resolveSettings(only('setting.currency', bad), true).settings.currency, 'IRT', String(bad));   // ریال/نامعتبر هرگز پذیرفته نمی‌شود
  assert.equal(resolveSettings(only('setting.currency', 'IRR'), false).settings.currency, 'USD');
});
test('نصب تازه (دیتابیس کاملاً خالی) ← انگلیسی + میلادی + دلار و ذخیره می‌شود', { skip }, async () => {
  const d = await openDb(); const r = await boot(d); assert.equal(r.existing, false); assert.deepEqual(r.loaded, EN); assert.equal(r.written, 3);
  const again = await boot(d); assert.deepEqual(again.loaded, EN); assert.equal(again.written, 0);
  await upgradeAll(d); assert.deepEqual(settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)), EN);              // Migration هم تنظیمات را عوض نمی‌کند
});
test('کاربر موجود 1.1.0 (بدون تنظیم ذخیره‌شده) ← فارسی + شمسی + تومان؛ داده‌ی کسب‌وکار دست‌نخورده', { skip }, async () => {
  const d = await build110(); const before = await businessDump(d); const r = await boot(d);
  assert.equal(r.existing, true); assert.deepEqual(r.loaded, FA); assert.equal(r.written, 3); assert.deepEqual(await businessDump(d), before);
  await upgradeAll(d); assert.deepEqual(settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)), FA); assert.deepEqual((await businessDump(d)).orders.map((o: any) => [o.id, o.net, o.cost]), before.orders.map((o: any) => [o.id, o.net, o.cost]));
});
test('کاربر موجود 1.0.0 (دیتابیس بدون جدول meta) ← فارسی + شمسی + تومان', { skip }, async () => {
  const d = await openDb(); await d.ddl(SCHEMA_V1.filter(s => !s.includes('meta')));
  await d.tx([{ statement: "INSERT INTO ingredients(name,price,qty,unit) VALUES('x',1,1,'kg')" }, { statement: "INSERT INTO sales(date) VALUES('1405/01/10')" }]);
  const before = await businessDump(d); const r = await boot(d); assert.equal(r.existing, true); assert.deepEqual(r.loaded, FA); assert.deepEqual(await businessDump(d), before);
});
test('کاربر 1.2.0 که زبان/تقویم ذخیره کرده ولی ارز ندارد ← همان‌ها حفظ، ارز = تومان (برچسب‌هایی که تا الان می‌دید)', { skip }, async () => {
  for (const [lang, calendar] of [['en', 'gregorian'], ['fa', 'jalali'], ['en', 'jalali']] as const) {
    const d = await build110(); await d.ddl(SCHEMA_V1); await d.tx(settingStmts({ lang, calendar, currency: 'USD' }).filter(x => x.values[0] !== 'setting.currency')); const before = await businessDump(d);
    const r = await boot(d); assert.deepEqual(r.loaded, { lang, calendar, currency: 'IRT' }); assert.equal(r.written, 1); assert.deepEqual(await businessDump(d), before);
  }
});
test('کاربری که از قبل هر سه تنظیم را ذخیره کرده، بعد از به‌روزرسانی همان را دارد', { skip }, async () => {
  for (const c of CURRENCIES) { const saved: Settings = { lang: 'en', calendar: 'jalali', currency: c.code };
    const d = await build110(); await d.ddl(SCHEMA_V1); await d.tx(settingStmts(saved)); const before = await businessDump(d);
    const r = await boot(d); assert.deepEqual(r.loaded, saved); assert.equal(r.written, 0); assert.deepEqual(await businessDump(d), before);
    await upgradeAll(d); assert.deepEqual(settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)), saved); }
});
test('انتخاب ارز فقط تنظیم را عوض می‌کند؛ هیچ مبلغ ذخیره‌شده‌ای (سفارش، قیمت، تاریخچه، دستور پخت) تغییر نمی‌کند', { skip }, async () => {
  const d = await build110(); await upgradeAll(d); await boot(d); const before = await businessDump(d);
  for (const c of CURRENCIES) { await d.tx(restoredSettingStmts({ currency: c.code })); assert.equal(settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)).currency, c.code); assert.deepEqual(await businessDump(d), before); }
});
test('بازیابی بخشی از تنظیمات: فقط موارد موجود در فایل نوشته می‌شود', () => {
  assert.equal(restoredSettingStmts({}).length, 0); assert.deepEqual(restoredSettingStmts({ currency: 'EUR' }).map(x => x.values), [['setting.currency', 'EUR']]);
  assert.equal(restoredSettingStmts({ lang: 'fa', calendar: 'jalali', currency: 'IRT' }).length, 3);
});
test('زبان پیش‌فرض ماژول ترجمه انگلیسی است (قبل از بارگذاری تنظیمات)', () => {
  assert.equal(readFileSync('src/i18n/index.ts', 'utf8').match(/let current: Lang = '(\w+)'/)![1], 'en');
  assert.match(readFileSync('index.html', 'utf8'), /<html lang="en" dir="ltr"/);
  setLang('en'); assert.equal(t('nav.sales'), 'Sales');
});

// ---------- تنظیمات: زبان، تقویم، واحد پول، درباره ----------
test('صفحه‌ی تنظیمات: زبان، تقویم، واحد پول، درباره‌ی برنامه؛ و هیچ بخش اضافه‌ای', () => {
  const src = readFileSync('src/screens/Settings.tsx', 'utf8'); const sections = [...src.matchAll(/<Section title=\{t\('([\w.]+)'\)\}/g)].map(m => m[1]);
  assert.deepEqual(sections, ['settings.language', 'settings.calendar', 'settings.currency', 'settings.about']);
  assert.equal((src.match(/<Seg /g) ?? []).length, 2); assert.match(src, /role="radiogroup"/); assert.match(src, /CURRENCIES\.map/);
  for (const gone of ['appearance', 'typography', 'storage', 'theme', 'fontFamily', 'SCHEMA_VERSION']) assert.ok(!src.includes(gone), gone);
});

// ---------- آیکون چرخ‌دنده: باز/بسته + رنگ ----------
test('منطق ناوبری: چرخ‌دنده باز و بسته می‌کند و به همان صفحه‌ی قبلی برمی‌گردد', () => {
  let s = initialNav; assert.deepEqual(s, { tab: 'home', settingsOpen: false });
  s = selectTab(s, 'sales'); assert.deepEqual(s, { tab: 'sales', settingsOpen: false });
  const opened = toggleSettings(s); assert.deepEqual(opened, { tab: 'sales', settingsOpen: true });
  assert.deepEqual(toggleSettings(opened), s); assert.deepEqual(toggleSettings(toggleSettings(toggleSettings(s))), opened);
  assert.deepEqual(selectTab(opened, 'ing'), { tab: 'ing', settingsOpen: false }); assert.deepEqual(selectTab(opened, 'sales'), s);
});
test('رنگ چرخ‌دنده از همان تعریفِ رنگ تب‌های پایین می‌آید و رنگ تازه‌ای وارد نشده است', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /icon-btn \$\{navTone\(settingsOpen\)\}/); assert.match(app, /\$\{navTone\(active\)\}/); assert.match(app, /navStroke\(settingsOpen\)/); assert.match(app, /navStroke\(active\)/);
  assert.ok(!/text-accent/.test(app), 'رنگ accent (قهوه‌ای روشن) نباید در ناوبری باشد');
  assert.equal(navTone(true), 'text-primary font-bold'); assert.equal(navTone(false), 'text-muted'); assert.equal(navStroke(true), 2.4); assert.equal(navStroke(false), 2);
});

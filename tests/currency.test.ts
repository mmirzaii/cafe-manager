import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
import { CURRENCIES, DEFAULT_CURRENCY, LEGACY_CURRENCY, isCurrency, currencyOf, symbolOf, withCurrency, stripIsolates, CurrencyCode } from '../src/lib/currency';
import { money, nf } from '../src/lib/fmt'; import { enDigits } from '../src/lib/fmt'; import { roundTo } from '../src/lib/precision'; import { setLang, setCurrency, t, TKey } from '../src/i18n'; import { fa } from '../src/i18n/fa'; import { en } from '../src/i18n/en';
import { parseBackupJson, parseBackupXlsx, buildBackupJson, buildBackupXlsx, normalizeBackup, TABLES, Tables, validateTables } from '../src/lib/backup'; import { Settings, restoredSettingStmts, settingsFromRows, SETTINGS_SELECT, SETTINGS_PARAMS } from '../src/lib/settings';
import { openDb, hasSqlite, freshV3, upgradeAll } from './helpers'; import { build110 } from './fixtures/db110'; import { insertStmt } from '../src/lib/migrate'; import { readXlsx, writeXlsx } from '../src/lib/xlsx';
const skip = !(await hasSqlite());
const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const SPEC: Record<CurrencyCode, string> = { USD: '$', EUR: '€', GBP: '£', IRT: 'Toman', AED: 'د.إ', TRY: '₺', CAD: 'C$', AUD: 'A$', CHF: 'CHF', JPY: '¥' };

test('فهرست ارزها دقیقاً همان ده ارز درخواستی است؛ ریال وجود ندارد', () => {
  assert.deepEqual(CURRENCIES.map(c => c.code), ['USD', 'EUR', 'GBP', 'IRT', 'AED', 'TRY', 'CAD', 'AUD', 'CHF', 'JPY']);
  for (const c of CURRENCIES) assert.equal(symbolOf(c.code, 'en'), SPEC[c.code], c.code);
  assert.equal(symbolOf('IRT', 'fa'), 'تومان'); assert.equal(symbolOf('IRT', 'en'), 'Toman');
  assert.ok(!CURRENCIES.some(c => (c.code as string) === 'IRR') && !isCurrency('IRR') && !isCurrency('irt') && !isCurrency('') && !isCurrency(null) && !isCurrency(5));
  for (const c of CURRENCIES) assert.ok(isCurrency(c.code));
  assert.equal(DEFAULT_CURRENCY, 'USD'); assert.equal(LEGACY_CURRENCY, 'IRT');
  assert.equal(currencyOf('XYZ' as any).code, 'USD');                                                            // کد ناشناخته ← بدون خطا، پیش‌فرض
  for (const c of CURRENCIES) { assert.ok(`currency.${c.code}` in fa && `currency.${c.code}` in en, c.code); assert.ok(!/Rial|ریال/.test((fa as any)[`currency.${c.code}`] + (en as any)[`currency.${c.code}`])); }
});
test('قالب نمایش هر ارز (انگلیسی)', () => {
  const f = (c: CurrencyCode) => stripIsolates(withCurrency('1,234', c, 'en'));
  assert.deepEqual(CURRENCIES.map(c => f(c.code)), ['$1,234', '€1,234', '£1,234', '1,234 Toman', '1,234 د.إ', '₺1,234', 'C$1,234', 'A$1,234', 'CHF 1,234', '¥1,234']);
});
test('قالب نمایش (فارسی): تومان «تومان» و رقم‌ها فارسی؛ دلار با دو رقم اعشار', () => {
  setLang('fa'); setCurrency('IRT'); assert.equal(stripIsolates(money(1234567)), '۱٬۲۳۴٬۵۶۷ تومان');
  setCurrency('USD'); assert.equal(stripIsolates(money(1234)), '$۱٬۲۳۴٫۰۰'); assert.equal(stripIsolates(money(0)), '$۰٫۰۰'); assert.equal(stripIsolates(money(0.1)), '$۰٫۱۰');
  const neg = stripIsolates(money(-1234)); assert.ok(neg.includes('$') && neg.indexOf('$') < neg.search(/[۰-۹]/), neg);
  setLang('en'); setCurrency('USD');
});
test('مبلغ منفی: علامت قبل از نماد', () => { setLang('en'); setCurrency('USD'); assert.equal(stripIsolates(money(-1234)), '-$1,234.00'); setCurrency('IRT'); assert.equal(stripIsolates(money(-1234)), '-1,234 Toman'); setCurrency('CHF'); assert.equal(stripIsolates(money(-5)), '-CHF 5.00'); setCurrency('JPY'); assert.equal(stripIsolates(money(-5)), '-¥5'); setCurrency('USD'); });
test('انتخاب ارز فقط نماد/رقم اعشار نمایش را عوض می‌کند؛ مقدار همان است (همه‌ی ارزها، هر دو زبان)', () => {
  const samples = [0, 1, 7, 999, 1000, 12345, 1234567, 100000000, 2500, 4409, 0.4, 2.6, 0.1, 19.99];
  for (const lang of ['en', 'fa'] as const) { setLang(lang);
    for (const n of samples) {
      const digitsOf = (s: string) => enDigits(stripIsolates(s)).replace(/[^0-9]/g, '');
      for (const c of CURRENCIES) { setCurrency(c.code); const dp = c.decimals; const want = dp === 0 ? String(Math.round(n)) : roundTo(n, dp).toFixed(dp).replace('.', '');
        assert.equal(digitsOf(money(n)), want, `${lang} ${c.code} ${n}`); }
      const seen = new Set<string>(); for (const c of CURRENCIES) { setCurrency(c.code); seen.add(stripIsolates(money(n))); } assert.equal(seen.size, CURRENCIES.length, 'نمادها متمایزند'); } }
  setLang('en'); setCurrency('USD');
});
test('برچسب {currency} در متن‌ها خودکار نماد ارز انتخابی است', () => {
  setLang('en'); setCurrency('EUR'); assert.equal(t('ing.price'), 'Purchase price (€)'); setCurrency('IRT'); assert.equal(t('ing.price'), 'Purchase price (Toman)'); setLang('fa'); assert.equal(t('prod.price'), 'قیمت فروش (تومان)');
  setCurrency('JPY'); assert.equal(t('prod.price'), 'قیمت فروش (¥)'); assert.equal(t('prod.price', { currency: 'X' }), 'قیمت فروش (X)'); setLang('en'); setCurrency('USD');
});
test('هیچ نماد/نام ارز ثابتی در کد نیست و همه‌ی نمایش‌های مالی از money() می‌آیند', () => {
  const ALLOWED = ['src/i18n/', 'src/lib/currency.ts'];
  const hard: string[] = [];
  for (const f of files('src')) { const normalized = f.replace(/\\/g, '/'); if (ALLOWED.some(a => normalized.includes(a))) continue; const s = strip(readFileSync(f, 'utf8')); if (/[€£₺¥]|Toman|تومان|common\.toman|\bIRR\b/.test(s)) hard.push(f); }
  assert.deepEqual(hard, []);
  assert.ok(!Object.keys(fa).some(k => k === 'common.toman') && !Object.values(fa).concat(Object.values(en) as any).some((v: string) => /\bRial\b|ریال/.test(v)));
  // مقدارهای پولی نباید مستقیم با nf() نمایش داده شوند
  const bad: string[] = [];
  for (const f of ['src/screens/Dashboard.tsx', 'src/screens/Reports.tsx', 'src/screens/Sales.tsx', 'src/screens/Products.tsx', 'src/screens/Ingredients.tsx', 'src/charts.tsx']) {
    const s = strip(readFileSync(f, 'utf8')); for (const m of s.matchAll(/\bnf\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)) if (/\b(price|cost|profit|rev|net|gross|discount_amt|sell_price|unit_cost|value)\b|\.(rev|cost|net|profit)\b|xCost|unitRate|costPerBase/.test(m[1]) && !/placeholder/.test(s.slice(Math.max(0, m.index! - 40), m.index!))) bad.push(`${f}: nf(${m[1]})`); }
  assert.deepEqual(bad, []);
  for (const f of ['Dashboard', 'Reports', 'Sales', 'Products', 'Ingredients']) assert.match(readFileSync(`src/screens/${f}.tsx`, 'utf8'), /\bmoney\b/, f); assert.match(readFileSync('src/charts.tsx', 'utf8'), /money\(p\.value\)/);
});

// ---------- پشتیبان‌گیری ----------
const mini = async (): Promise<Tables> => { const d = await freshV3(); await d.tx([{ statement: "INSERT INTO ingredients(name,price,qty,unit) VALUES('x',1000,1,'lb')" }, { statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('ingredient',1,1000,1,'lb',NULL,5)" }]);
  const t: Tables = {}; for (const x of TABLES) t[x.name] = await d.q(`SELECT * FROM ${x.name} ORDER BY id`); return validateTables(t); };
test('پشتیبان جدید (قالب 4) واحد پول را در JSON و Excel (هر دو زبان) نگه می‌دارد', { skip }, async () => {
  const tables = await mini(); const s = (currency: CurrencyCode): Settings => ({ lang: 'en', calendar: 'gregorian', currency });
  for (const c of CURRENCIES) {
    const j = parseBackupJson(buildBackupJson(tables, new Date(0), s(c.code))); assert.equal(j.sourceVersion, 4); assert.equal(j.settings!.currency, c.code); assert.equal(j.legacyCurrency, false); assert.deepEqual(j.tables, tables);
    for (const lang of ['fa', 'en'] as const) { const x = await parseBackupXlsx(await buildBackupXlsx(tables, new Date(0), 'uint8array', lang, s(c.code))); assert.equal(x.settings!.currency, c.code); assert.equal(x.legacyCurrency, false); assert.deepEqual(x.tables, tables); }
  }
});
test('پشتیبان قدیمی بدون واحد پول (قالب 1، 2، 3) سازگار می‌ماند و مبالغ «تومان» ثبت می‌شوند', { skip }, async () => {
  const tables = await mini(); const base = { app: 'cafe-manager', exportedAt: '2026-05-01T00:00:00Z', tables };
  const v3 = normalizeBackup({ ...base, version: 3, settings: { lang: 'en', calendar: 'jalali' } }); assert.deepEqual(v3.settings, { lang: 'en', calendar: 'jalali', currency: 'IRT' }); assert.equal(v3.legacyCurrency, true);
  const v3b = normalizeBackup({ ...base, version: 3 }); assert.deepEqual(v3b.settings, { currency: 'IRT' }); assert.deepEqual(v3b.tables, tables);
  const { orders, order_items, order_extras, ...rest } = tables; const v2 = normalizeBackup({ ...base, version: 2, tables: { ...tables, orders: orders.map(({ day, ...o }: any) => o) } }); assert.deepEqual(v2.settings, { currency: 'IRT' }); assert.equal(v2.legacyCurrency, true); assert.deepEqual(v2.tables, tables); void rest; void order_items; void order_extras;
  // حتی اگر فایل قدیمی «currency: USD» داشته باشد، قالب قدیمی معتبر نیست ← تومان
  assert.equal(normalizeBackup({ ...base, version: 3, settings: { currency: 'USD' } }).settings!.currency, 'IRT');
});
test('کد ارز نامعتبر یا ناموجود در قالب 4: بی‌خطر؛ بدون ریال؛ بدون رد کردن فایل', { skip }, async () => {
  const tables = await mini(); const mk = (settings: any) => normalizeBackup({ app: 'cafe-manager', version: 4, exportedAt: 'x', tables, ...(settings === undefined ? {} : { settings }) });
  for (const bad of ['IRR', 'usd', 'XYZ', '', null, 5, {}, []]) { const r = mk({ lang: 'en', calendar: 'gregorian', currency: bad }); assert.equal(r.settings!.currency, 'IRT', String(bad)); assert.equal(r.legacyCurrency, true); assert.equal(r.settings!.lang, 'en'); }
  const none = mk(undefined); assert.deepEqual(none.settings, { currency: 'IRT' }); assert.deepEqual(mk({ lang: 'zz', calendar: 'q', currency: 'EUR' }).settings, { currency: 'EUR' });       // زبان/تقویم نامعتبر: نادیده (بدون تغییر)
});
test('Excel ساخته‌شده توسط نسخه‌های قبل (عنوان «قیمت خرید (تومان)» / «Purchase price (Toman)» و بدون ردیف ارز) بازیابی می‌شود', { skip }, async () => {
  const tables = await mini();
  for (const lang of ['fa', 'en'] as const) {
    const sheets = await readXlsx(await buildBackupXlsx(tables, new Date(0), 'uint8array', lang, { lang: 'en', calendar: 'gregorian', currency: 'USD' }));
    const old = lang === 'fa' ? ['قیمت خرید', 'قیمت خرید (تومان)'] : ['Purchase price', 'Purchase price (Toman)'];
    for (const sh of sheets) { sh.rows[0] = sh.rows[0].map(h => (h === old[0] ? old[1] : h)); }
    sheets[0].rows = sheets[0].rows.filter(r => !String(r[0]).startsWith('setting.')); sheets[0].rows = sheets[0].rows.map(r => (r[0] === 'version' ? ['version', 3] : r));
    const r = await parseBackupXlsx(await writeXlsx(sheets)); assert.deepEqual(r.tables, tables); assert.equal(r.settings!.currency, 'IRT'); assert.equal(r.legacyCurrency, true);
  }
});
async function restore(d: Awaited<ReturnType<typeof openDb>>, tables: Tables, settings: Partial<Settings> | null) {
  const set: any[] = []; for (const t of [...TABLES].reverse()) set.push({ statement: `DELETE FROM ${t.name}` }); for (const t of TABLES) for (const r of tables[t.name]) set.push(insertStmt(t.name, r)); if (settings) set.push(...restoredSettingStmts(settings)); await d.tx(set);
}
const dump = async (d: Awaited<ReturnType<typeof openDb>>) => { const o: any = {}; for (const x of TABLES) o[x.name] = await d.q(`SELECT * FROM ${x.name} ORDER BY id`); return o; };
test('بازیابی پشتیبان جدید: ارز اعمال می‌شود و داده‌ها (مبالغ، تاریخچه، snapshot سفارش‌ها) بی‌تغییرند', { skip }, async () => {
  const src = await build110(); await upgradeAll(src); const tables = validateTables(await dump(src)); const json = buildBackupJson(tables, new Date(0), { lang: 'fa', calendar: 'jalali', currency: 'EUR' });
  const dst = await freshV3(); const r = parseBackupJson(json); await restore(dst, r.tables, r.settings); assert.equal(settingsFromRows(await dst.q(SETTINGS_SELECT, SETTINGS_PARAMS)).currency, 'EUR'); assert.deepEqual(await dump(dst), tables);
  assert.equal((await dst.q('SELECT SUM(net) n FROM orders'))[0].n, (await src.q('SELECT SUM(net) n FROM orders'))[0].n);
});
test('بازیابی پشتیبان قدیمی روی نصب تازه (دلار): مبالغ قدیمی به «دلار» تغییر برچسب نمی‌خورند', { skip }, async () => {
  const src = await build110(); await upgradeAll(src); const tables = validateTables(await dump(src));
  const old = JSON.stringify({ app: 'cafe-manager', version: 3, exportedAt: 'x', settings: { lang: 'fa', calendar: 'jalali' }, tables });
  const dst = await freshV3(); await dst.tx(restoredSettingStmts({ lang: 'en', calendar: 'gregorian', currency: 'USD' }));          // نصب تازه‌ی 1.2.1 (دلار)
  const r = parseBackupJson(old); await restore(dst, r.tables, r.settings);
  assert.equal(settingsFromRows(await dst.q(SETTINGS_SELECT, SETTINGS_PARAMS)).currency, 'IRT'); assert.deepEqual(await dump(dst), tables);
});
test('فایل پشتیبان خراب ارز را تغییر نمی‌دهد (اعتبارسنجی قبل از هر نوشتن)', { skip }, async () => {
  const tables = await mini(); const bad = { app: 'cafe-manager', version: 4, tables: { ...tables, orders: [{ id: 1 }] }, settings: { currency: 'EUR' } };
  assert.throws(() => normalizeBackup(bad), /backup\.err/); const d = await freshV3(); await d.tx(restoredSettingStmts({ currency: 'GBP' }));
  try { normalizeBackup(bad); } catch { /* هیچ نوشتنی انجام نمی‌شود */ } assert.equal(settingsFromRows(await d.q(SETTINGS_SELECT, SETTINGS_PARAMS)).currency, 'GBP');
});


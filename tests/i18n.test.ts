import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync, statSync } from 'node:fs'; import { join } from 'node:path';
import { fa } from '../src/i18n/fa'; import { en } from '../src/i18n/en'; import { t, setLang, getLang, dirOf, errText, unitLabel } from '../src/i18n'; import { AppError } from '../src/lib/errors';
import { nf, nd } from '../src/lib/fmt'; import { UNITS } from '../src/lib/units'; import { TABLES } from '../src/lib/backup'; import { TABLE_LABELS, COL_LABELS } from '../src/i18n/backupLabels';
// فقط «حرف» فارسی/عربی (جداکننده‌ها و ارقام مثل ٬ ٫ ، ۱ مجازند)
const PERSIAN_LETTERS = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06D5\u06FA-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

test('هر دو دیکشنری دقیقاً کلیدهای یکسان دارند و خالی نیستند', () => {
  assert.deepEqual(Object.keys(fa).sort(), Object.keys(en).sort());
  for (const k of Object.keys(fa)) { assert.ok((fa as any)[k].length > 0, k); assert.ok((en as any)[k].length > 0, k); }
});
test('پارامترهای {x} در دو زبان یکی است', () => {
  const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for (const k of Object.keys(fa)) assert.equal(ph((fa as any)[k]), ph((en as any)[k]), k);
});
test('متن انگلیسی هیچ حرف فارسی ندارد (جز نام زبان فارسی)', () => {
  for (const [k, v] of Object.entries(en)) if (k !== 'lang.fa' && k !== 'settings.sampleFa') assert.ok(!PERSIAN_LETTERS.test(v), `${k}: ${v}`);
  assert.equal(en['lang.fa'], 'فارسی');
});
test('هیچ متن فارسی‌ای بیرون از src/i18n در کد نیست (رشته‌ها و JSX)', () => {
  const bad: string[] = [];
  for (const f of files('src')) { if (f.replace(/\\/g, '/').includes('/i18n/')) continue; const m = strip(readFileSync(f, 'utf8')).match(PERSIAN_LETTERS); if (m) bad.push(f); }
  assert.deepEqual(bad, []);
});
test('هر کلید ترجمه‌ای که در کد استفاده شده تعریف شده است', () => {
  const used = new Set<string>(); const re = /['"`]((?:@table\.)?(?:app|common|nav|dash|chart|ing|prod|sales|order|reports|settings|backup|date|lang|calendar|db|table|unit)\.[A-Za-z0-9_.]+)['"`]/g;
  for (const f of files('src')) { if (f.replace(/\\/g, '/').includes('/i18n/')) continue; for (const m of readFileSync(f, 'utf8').matchAll(re)) used.add(m[1].replace('@', '')); }
  const missing = [...used].filter(k => !(k in fa)); assert.deepEqual(missing, []);
  for (const u of Object.keys(UNITS)) assert.ok(`unit.${u}` in fa, u); for (const g of ['g', 'oz', 'ml', 'piece']) assert.ok(`unit.base.${g}` in fa);
  for (const tb of TABLES) assert.ok(`table.${tb.name}` in fa, tb.name);
});
test('کلیدهای استفاده‌نشده‌ی دیکشنری وجود ندارد (کد مرده)', () => {
  const src = files('src').filter(f => !f.replace(/\\/g, '/').includes('/i18n/')).map(f => readFileSync(f, 'utf8')).join('\n'); const dyn = /^(unit\.|table\.|backup\.err\.|currency\.)/;
  assert.deepEqual(Object.keys(fa).filter(k => !dyn.test(k) && !src.includes(`'${k}'`) && !src.includes(`"${k}"`) && !src.includes('`' + k + '`')), []);
});
test('تغییر زبان: t، جهت صفحه، واحدها و اعداد', () => {
  setLang('fa'); assert.equal(t('nav.sales'), 'فروش'); assert.equal(dirOf('fa'), 'rtl'); assert.equal(unitLabel('kg'), 'کیلوگرم'); assert.equal(nf(1234567), '۱٬۲۳۴٬۵۶۷'); assert.equal(nd(12.5), '۱۲٫۵');
  setLang('en'); assert.equal(getLang(), 'en'); assert.equal(t('nav.sales'), 'Sales'); assert.equal(dirOf('en'), 'ltr'); assert.equal(unitLabel('kg'), 'Kilogram'); assert.equal(nf(1234567), '1,234,567'); assert.equal(nd(12.5), '12.5');
  assert.equal(t('dash.title', { date: '2026/12/09' }), 'Today · 2026/12/09'); assert.equal(t('nav.sales', undefined, 'fa'), 'فروش'); setLang('fa');
});
test('خطاهای قابل ترجمه با پارامتر @کلید در هر دو زبان', () => {
  const e = new AppError('backup.err.empty', { table: '@table.orders', row: 3, field: 'day' });
  assert.equal(errText(e, 'en'), '“Orders” row 3: “day” is empty'); assert.equal(errText(e, 'fa'), '«سفارشات» ردیف 3: مقدار «day» خالی است');
  assert.equal(errText(new Error('plain')), 'plain');
});
test('برچسب‌های Excel برای هر جدول و ستون در هر دو زبان تعریف شده‌اند', () => {
  for (const tb of TABLES) { assert.ok(TABLE_LABELS[tb.name].fa && TABLE_LABELS[tb.name].en); for (const c of tb.cols) assert.ok(COL_LABELS[tb.name][c[0]].fa && COL_LABELS[tb.name][c[0]].en, `${tb.name}.${c[0]}`); }
});

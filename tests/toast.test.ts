import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
import { TOAST_MS, nextToast, ToastState } from '../src/lib/toast'; import { UNITS, U, compatibleUnits } from '../src/lib/units';
const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
const rd = (f: string) => readFileSync(f, 'utf8');

test('اعلان: موفقیت کوتاه و خودکار، خطا کمی بلندتر ولی خودکار؛ تازه جایگزین قبلی می‌شود (هیچ صف/انباشتی نیست)', () => {
  assert.ok(TOAST_MS.success >= 1000 && TOAST_MS.success <= 2500, String(TOAST_MS.success)); assert.ok(TOAST_MS.error > TOAST_MS.success && TOAST_MS.error <= 6000, String(TOAST_MS.error));
  let s: ToastState | null = null; s = nextToast(s, 'Saved', 'success'); const first = s; s = nextToast(s, 'Saved', 'success'); s = nextToast(s, 'Deleted', 'success'); s = nextToast(s, 'oops', 'error');
  assert.equal(first.id, 1); assert.equal(s.id, 4); assert.deepEqual({ m: s.message, t: s.tone }, { m: 'oops', t: 'error' });            // فقط یک اعلان (آخرین)؛ شناسه‌ی جدید = زمان‌سنج از نو
});
test('اعلان‌ها غیرمسدودکننده‌اند: بالای صفحه، pointer-events-none، زمان‌سنج با پاک‌سازی، api پایدار', () => {
  const d = rd('src/dialogs.tsx');
  assert.match(d, /pointer-events-none fixed inset-x-0 z-\[70\]/); assert.match(d, /top-\[calc\(env\(safe-area-inset-top\)\+3\.5rem\)\]/); assert.ok(!/bottom-\d+/.test(d.slice(d.indexOf('toastState &&'))), 'اعلان نباید پایین صفحه باشد (دکمه‌ی «سفارش جدید» را می‌پوشاند)');
  assert.match(d, /clearTimeout\(timer\.current\); setToast/); assert.match(d, /useEffect\(\(\) => \(\) => clearTimeout\(timer\.current\), \[\]\)/); assert.match(d, /useMemo<DialogApi>/); assert.match(d, /TOAST_MS\[tone\]/);
  assert.match(d, /data-tone=\{toastState\.tone\}/); assert.match(d, /bg-error/); assert.match(d, /bg-success/);                                  // خطا از موفقیت قابل تشخیص است
  assert.ok(!/onClick/.test(d.slice(d.indexOf('toastState &&'))), 'اعلان نباید کلیک بخواهد');
});
test('پیام‌های موفقیت پنجره‌ی مسدودکننده نیستند؛ تأییدهای واقعی (حذف، بازیابی) و خطاها پنجره می‌مانند', () => {
  const bc = rd('src/screens/BackupCard.tsx'); assert.ok(!/alert\(t\('backup\.done'\)\)/.test(bc)); assert.match(bc, /toast\(t\('backup\.done'\)\)/); assert.match(bc, /confirm\(t\('backup\.confirm'/); assert.match(bc, /alert\(t\('backup\.failed'/);
  for (const f of ['Ingredients', 'Products', 'Sales']) { const s = rd(`src/screens/${f}.tsx`); assert.match(s, /toast\(t\('common\.saved'\)\)/, f); assert.match(s, /toast\(t\('common\.deleted'\)\)/, f); assert.match(s, /confirm\(/, f); for (const m of s.matchAll(/alert\(t\('common\.(saved|deleted)'\)/g)) assert.fail('alert for success: ' + m[0]); }
});
test('ثبت سریع سفارش: ذخیره‌ی هم‌زمان/دوباره محافظت‌شده است', () => {
  const s = rd('src/screens/Sales.tsx'); assert.match(s, /const saving = useRef\(false\)/); assert.match(s, /if \(saving\.current\) return; saving\.current = true; try \{ await doSave\(\); \} finally \{ saving\.current = false; \}/);
});
test('انتخاب‌گر واحد: هیچ <select> بومی در برنامه نیست و فقط UnitPicker (هم‌خانواده‌ی انتخاب‌گرهای تاریخ/ساعت) است', () => {
  const bad = files('src').filter(f => /<select\b|<option\b/.test(rd(f))); assert.deepEqual(bad, []);
  const up = rd('src/UnitPicker.tsx'), dp = rd('src/DatePicker.tsx'), tp = rd('src/TimePicker.tsx');
  assert.match(up, /import \{ Modal \} from '\.\/ui'/); for (const cls of ['rounded-btn border px-3 py-2 min-h-[var(--touch)] text-start', 'border-primary bg-primary/5', 'btn2 w-full']) assert.ok(up.includes(cls), cls);
  assert.match(dp, /import \{ Modal \} from '\.\/ui'/); assert.match(tp, /import \{ Modal \} from '\.\/ui'/);
  for (const f of ['Ingredients', 'Products', 'Sales']) assert.match(rd(`src/screens/${f}.tsx`), /<UnitPicker /, f);
});
test('مقدار و شناسه‌ی واحدها بدون تغییر؛ هر واحد ذخیره‌شده‌ی قبلی در گزینه‌ها هست', () => {
  assert.deepEqual(Object.keys(UNITS), ['kg', 'g', 'lb', 'oz', 'L', 'ml', 'pack', 'piece']);   // همان شناسه‌های ذخیره‌شده؛ فقط lb/oz از 1.2.1 اضافه است
  for (const u of Object.keys(UNITS) as U[]) { assert.ok(compatibleUnits(u).includes(u), u); assert.ok((Object.keys(UNITS) as U[]).includes(u)); }
  for (const legacy of ['kg', 'g', 'L', 'ml', 'pack', 'piece']) assert.ok(legacy in UNITS, legacy);
  assert.match(rd('src/screens/Ingredients.tsx'), /options=\{Object\.keys\(UNITS\) as U\[\]\}/);
});

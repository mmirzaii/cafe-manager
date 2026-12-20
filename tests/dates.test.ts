import test from 'node:test'; import assert from 'node:assert/strict';
import { isJalaliLeap, monthLength, ymdIn, isoFromCal, monthRangeIso, shiftMonth, formatDate, addDays, diffDays, weekdayOf, weekStart, parseIso, isoOfDate, tsOfIso, isoOfTs, clockOf, jalaliStrToIso, isoToJalaliStr, monthOfIso, localizeDigits, monthTitle } from '../src/lib/dates';
import { toSeries, DayRow } from '../src/lib/series'; import { sanitizeSettings, DEFAULT_SETTINGS, settingsFromRows, settingStmts } from '../src/lib/settings';

test('تبدیل میلادی ↔ جلالی (نقاط شناخته‌شده)', () => {
  assert.deepEqual(ymdIn('jalali', '2026-03-21'), { y: 1405, m: 1, d: 1 });      // نوروز ۱۴۰۵
  assert.deepEqual(ymdIn('jalali', '2025-03-21'), { y: 1404, m: 1, d: 1 });
  assert.deepEqual(ymdIn('jalali', '2024-03-20'), { y: 1403, m: 1, d: 1 });
  assert.equal(isoFromCal('jalali', { y: 1405, m: 9, d: 7 }), '2026-11-28');
  assert.deepEqual(ymdIn('gregorian', '2026-09-07'), { y: 2026, m: 9, d: 7 });
  assert.equal(isoFromCal('gregorian', { y: 2026, m: 9, d: 7 }), '2026-09-07');
});
test('رفت‌وبرگشت هر روز در ۵۰ سال، در هر دو تقویم', () => {
  for (let d = '1990-01-01'; d < '2040-01-01'; d = addDays(d, 1)) {
    for (const cal of ['jalali', 'gregorian'] as const) assert.equal(isoFromCal(cal, ymdIn(cal, d)), d);
  }
});
test('سال کبیسه جلالی و میلادی', () => {
  for (const [y, leap] of [[1399, true], [1403, true], [1404, false], [1405, false], [1408, true], [1400, false]] as const) assert.equal(isJalaliLeap(y), leap, String(y));
  assert.equal(monthLength('jalali', 1403, 12), 30); assert.equal(monthLength('jalali', 1404, 12), 29);
  assert.equal(isoFromCal('jalali', { y: 1404, m: 12, d: 30 }), null);              // ۳۰ اسفند سال غیرکبیسه وجود ندارد
  assert.equal(isoFromCal('jalali', { y: 1403, m: 12, d: 30 }), '2025-03-20');
  assert.equal(monthLength('gregorian', 2024, 2), 29); assert.equal(monthLength('gregorian', 2026, 2), 28); assert.equal(monthLength('gregorian', 1900, 2), 28); assert.equal(monthLength('gregorian', 2000, 2), 29);
  assert.equal(isoFromCal('gregorian', { y: 2026, m: 2, d: 29 }), null);
});
test('طول ماه‌های جلالی', () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, i) => monthLength('jalali', 1405, i + 1)), [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29]);
});
test('مرز ماه و سال', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(addDays('2026-03-01', -1), '2026-02-28'); assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(isoFromCal('jalali', { y: 1405, m: 12, d: 29 }), '2027-03-20'); assert.equal(addDays('2027-03-20', 1), '2027-03-21');
  assert.deepEqual(ymdIn('jalali', '2027-03-21'), { y: 1406, m: 1, d: 1 });
  assert.deepEqual(monthRangeIso('jalali', 1405, 7), ['2026-09-23', '2026-10-22']);
  assert.deepEqual(monthRangeIso('gregorian', 2026, 2), ['2026-02-01', '2026-02-28']);
  assert.deepEqual(shiftMonth(1405, 1, -1), { y: 1404, m: 12 }); assert.deepEqual(shiftMonth(2026, 12, 1), { y: 2027, m: 1 }); assert.deepEqual(shiftMonth(2026, 3, -15), { y: 2024, m: 12 });
  assert.deepEqual(monthOfIso('jalali', '2026-11-28').range, ['2026-11-22', '2026-12-21']);
  assert.equal(diffDays('2026-01-01', '2027-01-01'), 365);
});
test('قالب نمایش: کامل، فشرده، بلند، روز هفته، ارقام', () => {
  assert.equal(formatDate('2026-11-28', 'jalali', 'en', 'full'), '1405/09/07');
  assert.equal(formatDate('2026-11-28', 'jalali', 'fa', 'full'), '۱۴۰۵/۰۹/۰۷');
  assert.equal(formatDate('2026-09-07', 'gregorian', 'en', 'full'), '2026/09/07');
  assert.equal(formatDate('2026-09-07', 'gregorian', 'en', 'compact'), '07/09'); assert.equal(formatDate('2026-11-28', 'jalali', 'en', 'compact'), '07/09');
  assert.equal(formatDate('2026-11-28', 'jalali', 'fa', 'compact'), '۰۷/۰۹');
  assert.equal(formatDate('2026-11-28', 'jalali', 'fa', 'long'), '۷ آذر ۱۴۰۵'); assert.equal(formatDate('2026-11-28', 'jalali', 'en', 'long'), '7 Azar 1405'); assert.equal(formatDate('2026-09-07', 'gregorian', 'en', 'long'), '7 September 2026');
  assert.equal(formatDate('2026-12-09', 'gregorian', 'en', 'weekday'), 'Wednesday'); assert.equal(formatDate('2026-12-09', 'jalali', 'fa', 'weekday'), 'چهارشنبه');
  assert.equal(formatDate('garbage', 'jalali', 'en'), 'garbage');
  assert.equal(localizeDigits('12/07', 'fa'), '۱۲/۰۷'); assert.equal(monthTitle('jalali', 'en', 1405, 9), 'Azar 1405');
});
test('قالب‌ها با گذر از مرز سال/ماه ثابت و بدون ابهام‌اند', () => {
  assert.equal(formatDate('2027-03-20', 'jalali', 'en', 'full'), '1405/12/29'); assert.equal(formatDate('2027-03-21', 'jalali', 'en', 'full'), '1406/01/01');
  assert.equal(formatDate('2026-12-31', 'gregorian', 'en', 'full'), '2026/12/31'); assert.equal(formatDate('2027-01-01', 'gregorian', 'en', 'full'), '2027/01/01');
});
test('روز هفته و شروع هفته', () => {
  assert.equal(weekdayOf('2026-12-09'), 3); assert.equal(weekStart('jalali', 'en'), 6); assert.equal(weekStart('gregorian', 'en'), 0); assert.equal(weekStart('gregorian', 'fa'), 6);
});
test('تاریخ‌های قدیمی متنی جلالی و سازگاری', () => {
  assert.equal(jalaliStrToIso('1405/01/10'), '2026-03-30'); assert.equal(jalaliStrToIso('۱۴۰۵/۰۱/۱۰'), '2026-03-30'); assert.equal(jalaliStrToIso('1404/12/30'), null); assert.equal(jalaliStrToIso('x'), null);
  assert.equal(isoToJalaliStr('2026-03-30'), '1405/01/10');
  assert.equal(parseIso('2026-02-30'), null); assert.ok(parseIso('2024-02-29'));
});
test('روز محلی و timestamp (مستقل از منطقه‌ی زمانی)', () => {
  const ts = tsOfIso('2026-06-10', 23, 30); assert.equal(isoOfTs(ts), '2026-06-10'); assert.equal(clockOf(ts), '23:30');
  const ts2 = tsOfIso('2026-06-11', 0, 5); assert.equal(isoOfTs(ts2), '2026-06-11');   // بعد از نیمه‌شب ← روز بعد
  assert.equal(isoOfDate(new Date(2026, 0, 1, 0, 0, 0)), '2026-01-01'); assert.equal(isoOfDate(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
});

test('نمودار: برچسب روز/ماه، پر کردن روزهای خالی، مرز ماه و سال', () => {
  const rows: DayRow[] = [{ day: '2026-12-30', n: 1, rev: 100, cost: 40, disc: 0 }, { day: '2027-01-02', n: 2, rev: 250, cost: 90, disc: 0 }];
  const g = toSeries(rows, '2026-12-29', '2027-01-03', 'gregorian', 'en');
  assert.deepEqual(g.map(p => p.label), ['29/12', '30/12', '31/12', '01/01', '02/01', '03/01']); assert.deepEqual(g.map(p => p.rev), [0, 100, 0, 0, 250, 0]);
  assert.equal(g[3].full, '2027/01/01');
  const j = toSeries([], '2027-03-19', '2027-03-22', 'jalali', 'en');                     // اسفند ۱۴۰۵ → فروردین ۱۴۰۶
  assert.deepEqual(j.map(p => p.label), ['28/12', '29/12', '01/01', '02/01']); assert.deepEqual(j.map(p => p.full), ['1405/12/28', '1405/12/29', '1406/01/01', '1406/01/02']);
  const f = toSeries([], '2026-11-28', '2026-11-28', 'jalali', 'fa'); assert.equal(f[0].label, '۰۷/۰۹'); assert.equal(f[0].full, '۱۴۰۵/۰۹/۰۷');
  assert.equal(toSeries(rows, '2026-01-01', '2026-12-31', 'gregorian', 'en').length, 2);   // بازه‌ی خیلی بلند: فقط روزهای دارای فروش
});
test('تغییر تقویم، داده‌ی ذخیره‌شده را عوض نمی‌کند: همان روز ISO در هر دو تقویم', () => {
  const stored = '2026-11-28'; const a = formatDate(stored, 'jalali', 'en'), b = formatDate(stored, 'gregorian', 'en');
  assert.notEqual(a, b); assert.equal(isoFromCal('jalali', ymdIn('jalali', stored)), stored); assert.equal(isoFromCal('gregorian', ymdIn('gregorian', stored)), stored);
});
test('تنظیمات: پیش‌فرض نصب تازه، اعتبارسنجی و ذخیره‌شدن', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { lang: 'en', calendar: 'gregorian', currency: 'USD' });                 // پیش‌فرض نصب تازه
  assert.deepEqual(sanitizeSettings({ lang: 'fa', calendar: 'jalali', currency: 'IRT' }), { lang: 'fa', calendar: 'jalali', currency: 'IRT' });
  assert.deepEqual(sanitizeSettings({ lang: 'de', calendar: 5, currency: 'IRR' }), DEFAULT_SETTINGS); assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings({ lang: 'fa' }), { lang: 'fa', calendar: 'gregorian', currency: 'USD' });
  assert.deepEqual(settingsFromRows([]), DEFAULT_SETTINGS);
  assert.equal(settingStmts({ lang: 'en', calendar: 'gregorian', currency: 'EUR' }).length, 3);
});

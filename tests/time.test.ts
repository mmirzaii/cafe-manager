import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
import { HOURS, MINUTE_QUICK, formatHm, parseHm, setHour, setMinute, stepMinute } from '../src/lib/time'; import { tsOfIso, isoOfTs, clockOf, addDays } from '../src/lib/dates'; import { buildOrderStmts } from '../src/lib/orders';
const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });

test('قالب و خواندن ساعت', () => {
  assert.equal(formatHm({ h: 7, m: 5 }), '07:05'); assert.equal(formatHm({ h: 23, m: 59 }), '23:59'); assert.equal(formatHm({ h: 0, m: 0 }), '00:00');
  assert.deepEqual(parseHm('14:35'), { h: 14, m: 35 }); assert.deepEqual(parseHm('9:05'), { h: 9, m: 5 });
  for (const bad of ['24:00', '12:60', '12:5', 'ab', '', '12-30', '-1:00']) assert.equal(parseHm(bad), null, bad);
  assert.equal(HOURS.length, 24); assert.deepEqual([...MINUTE_QUICK], [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
});
test('انتخاب ساعت و دقیقه (محدود به ۰–۲۳ و ۰–۵۹)', () => {
  let t = { h: 14, m: 35 }; t = setHour(t, 9); assert.deepEqual(t, { h: 9, m: 35 }); t = setMinute(t, 5); assert.deepEqual(t, { h: 9, m: 5 });
  assert.deepEqual(setHour(t, 99), { h: 23, m: 5 }); assert.deepEqual(setHour(t, -3), { h: 0, m: 5 }); assert.deepEqual(setMinute(t, 75), { h: 9, m: 59 }); assert.deepEqual(setMinute(t, -1), { h: 9, m: 0 });
});
test('+/− یک دقیقه: در همان ساعت می‌چرخد و ساعت را عوض نمی‌کند', () => {
  assert.deepEqual(stepMinute({ h: 10, m: 35 }, 1), { h: 10, m: 36 }); assert.deepEqual(stepMinute({ h: 10, m: 59 }, 1), { h: 10, m: 0 }); assert.deepEqual(stepMinute({ h: 10, m: 0 }, -1), { h: 10, m: 59 }); assert.deepEqual(stepMinute({ h: 23, m: 59 }, 1), { h: 23, m: 0 });
});
test('تغییر ساعت، روز را عوض نمی‌کند؛ تغییر روز، ساعت را (در هر منطقه‌ی زمانی)', () => {
  for (const day of ['2026-01-01', '2026-03-08', '2026-03-29', '2026-06-30', '2026-10-25', '2026-12-31', '2027-02-28']) {
    for (const [h, m] of [[0, 0], [0, 1], [3, 30], [12, 0], [14, 35], [23, 59]]) {
      const ts = tsOfIso(day, h, m); assert.equal(isoOfTs(ts), day, `${day} ${h}:${m}`);                       // همان روز
      if (h === 3 && m === 30 && (day === '2026-03-08' || day === '2026-03-29')) continue;                      // ساعت ناموجودِ شروع ساعت تابستانی در بعضی مناطق
      assert.equal(clockOf(ts), formatHm({ h, m }), `${day} ${h}:${m}`);                                        // همان ساعت
      const next = tsOfIso(addDays(day, 1), h, m); assert.equal(isoOfTs(next), addDays(day, 1)); assert.equal(clockOf(next), formatHm({ h, m }));
    }
  }
});
test('زمان سفارش و ذخیره: روز و ساعت از ts می‌آیند و سازگار با قالب قبلی است', () => {
  const ts = tsOfIso('2026-06-10', 14, 35); const r = buildOrderStmts({ id: 1, isNew: true, ts, pct: 0, rows: [{ product_id: 1, name: 'x', price: 10, cost: 4, qty: 1 }], extras: [] });
  assert.equal(r.stmts[0].values![1], ts); assert.equal(r.stmts[0].values![3], '2026-06-10');                       // ts + day (ISO) مثل 1.2.0
  const later = tsOfIso('2026-06-10', 14, 36); assert.ok(later - ts === 60000);                                      // ساعت دقیقه‌ای
});
test('هیچ انتخاب‌گر بومی اندروید در کد نیست: نه input[type=time]، نه showPicker، نه پلاگین انتخاب ساعت', () => {
  const bad: string[] = [];
  for (const f of files('src')) { const s = readFileSync(f, 'utf8'); if (/type=["']time["']|type: ["']time["']|showPicker|datetime-local|type=["']date["']|DateTimePicker/.test(s)) bad.push(f); }
  assert.deepEqual(bad, []);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')); const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  assert.deepEqual(deps.filter(d => /picker|datepicker|timepicker|flatpickr|react-datepicker|mui|date-fns|dayjs|moment/i.test(d)), []);            // وابستگی تازه‌ای برای تاریخ/ساعت نیست
});
test('TimePicker از همان Modal و کلاس‌های DatePicker استفاده می‌کند (یک خانواده‌ی رابط)', () => {
  const tp = readFileSync('src/TimePicker.tsx', 'utf8'), dp = readFileSync('src/DatePicker.tsx', 'utf8');
  assert.match(tp, /import \{ Modal \} from '\.\/ui'/); assert.match(dp, /import \{ Modal \} from '\.\/ui'/);
  for (const cls of ['h-11 rounded-full', 'bg-primary text-white font-bold', 'hover:bg-line/50', 'btn2 flex-1', 'min-h-[var(--touch)]', 'text-start']) assert.ok(tp.includes(cls) && dp.includes(cls), cls);
  assert.match(readFileSync('src/screens/Sales.tsx', 'utf8'), /<TimePicker /); assert.match(readFileSync('src/screens/Sales.tsx', 'utf8'), /<DatePicker label=\{t\('sales\.date'\)\}/);
});

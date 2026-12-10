// ★ تنها جای تبدیل و قالب‌بندی تاریخ. قاعده: تاریخ‌ها همیشه به‌صورت میلادی ذخیره می‌شوند —
//   «روز» = رشته‌ی ISO به شکل YYYY-MM-DD (به‌وقت محلی) و «لحظه» = timestamp میلی‌ثانیه.
//   تقویم انتخابی (جلالی/میلادی) فقط برای نمایش و ورودی است و هرگز روی داده‌ی ذخیره‌شده اثر نمی‌گذارد.
import { toJalali, toGregorian } from './jalali';
import { Calendar, Lang, MONTH_NAMES, WEEKDAYS_LONG } from '../i18n/names';
export type { Calendar, Lang };
export interface YMD { y: number; m: number; d: number; }
const p2 = (n: number) => String(n).padStart(2, '0');

// ---------- روز ISO ----------
export const isoFromYMD = ({ y, m, d }: YMD) => `${String(y).padStart(4, '0')}-${p2(m)}-${p2(d)}`;
export function parseIso(s: string): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3]; const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, m: mo, d } : null;
}
export const isValidIso = (s: string) => parseIso(s) !== null;
/** روز (به‌وقت محلی دستگاه) یک لحظه یا یک Date */
export const isoOfDate = (d: Date) => isoFromYMD({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
export const isoOfTs = (ts: number) => isoOfDate(new Date(ts));
export const todayIso = (now: Date = new Date()) => isoOfDate(now);
export const addDays = (iso: string, n: number) => { const { y, m, d } = parseIso(iso)!; const t = new Date(Date.UTC(y, m - 1, d + n)); return isoFromYMD({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }); };
export const diffDays = (a: string, b: string) => { const x = parseIso(a)!, y = parseIso(b)!; return Math.round((Date.UTC(y.y, y.m - 1, y.d) - Date.UTC(x.y, x.m - 1, x.d)) / 86400000); };
/** لحظه‌ی ساعت hh:mm از روز iso به‌وقت محلی */
export const tsOfIso = (iso: string, hh = 12, mm = 0) => { const { y, m, d } = parseIso(iso)!; return new Date(y, m - 1, d, hh, mm, 0, 0).getTime(); };
export const clockOf = (ts: number) => { const d = new Date(ts); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
/** 0=یکشنبه … 6=شنبه */
export const weekdayOf = (iso: string) => { const { y, m, d } = parseIso(iso)!; return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

// ---------- تقویم ----------
export const isJalaliLeap = (y: number) => { const [jy, jm, jd] = toJalali(...toGregorian(y, 12, 30)); return jy === y && jm === 12 && jd === 30; };
export function monthLength(cal: Calendar, y: number, m: number) {
  if (cal === 'gregorian') return new Date(Date.UTC(y, m, 0)).getUTCDate();
  return m <= 6 ? 31 : m <= 11 ? 30 : isJalaliLeap(y) ? 30 : 29;
}
export function ymdIn(cal: Calendar, iso: string): YMD {
  const g = parseIso(iso)!; if (cal === 'gregorian') return g;
  const [y, m, d] = toJalali(g.y, g.m, g.d); return { y, m, d };
}
/** تاریخ در تقویم cal ← روز ISO (null اگر تاریخ وجود نداشته باشد، مثل ۳۱ مهر) */
export function isoFromCal(cal: Calendar, { y, m, d }: YMD): string | null {
  if (m < 1 || m > 12 || d < 1 || d > monthLength(cal, y, m) || y < 1 || y > 9999) return null;
  if (cal === 'gregorian') return isoFromYMD({ y, m, d });
  const [gy, gm, gd] = toGregorian(y, m, d); return isoFromYMD({ y: gy, m: gm, d: gd });
}
export const monthRangeIso = (cal: Calendar, y: number, m: number): [string, string] => [isoFromCal(cal, { y, m, d: 1 })!, isoFromCal(cal, { y, m, d: monthLength(cal, y, m) })!];
export const shiftMonth = (y: number, m: number, delta: number) => { const k = y * 12 + (m - 1) + delta; return { y: Math.floor(k / 12), m: (k % 12 + 12) % 12 + 1 }; };
/** ماه جاری (به نسبت تقویم) که iso در آن است */
export const monthOfIso = (cal: Calendar, iso: string) => { const { y, m } = ymdIn(cal, iso); return { y, m, range: monthRangeIso(cal, y, m) }; };
/** ستون اول هفته: برای تقویم جلالی یا رابط فارسی شنبه، وگرنه یکشنبه */
export const weekStart = (cal: Calendar, lang: Lang) => (cal === 'jalali' || lang === 'fa' ? 6 : 0);

// ---------- نمایش ----------
const FA = '۰۱۲۳۴۵۶۷۸۹';
export const localizeDigits = (s: string, lang: Lang) => (lang === 'fa' ? s.replace(/\d/g, d => FA[+d]) : s);
export type DateStyle = 'full' | 'compact' | 'long' | 'weekday';
/** full=«1405/09/07» · compact=«07/09» (روز/ماه) · long=«7 آذر 1405» · weekday=«چهارشنبه» */
export function formatDate(iso: string, cal: Calendar, lang: Lang, style: DateStyle = 'full'): string {
  if (!parseIso(iso)) return iso;
  const { y, m, d } = ymdIn(cal, iso);
  const s = style === 'compact' ? `${p2(d)}/${p2(m)}` : style === 'long' ? `${d} ${MONTH_NAMES[cal][lang][m - 1]} ${y}` : style === 'weekday' ? WEEKDAYS_LONG[lang][weekdayOf(iso)] : `${String(y).padStart(4, '0')}/${p2(m)}/${p2(d)}`;
  return localizeDigits(s, lang);
}
export const monthTitle = (cal: Calendar, lang: Lang, y: number, m: number) => localizeDigits(`${MONTH_NAMES[cal][lang][m - 1]} ${y}`, lang);

// ---------- سازگاری با نسخه‌های قبل (تاریخ جلالی ذخیره‌شده به‌صورت متن) ----------
const faToEn = (s: string) => s.replace(/[۰-۹]/g, c => String(FA.indexOf(c))).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
export function jalaliStrToIso(s: string): string | null {
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(faToEn(String(s)).trim()); if (!m) return null;
  return isoFromCal('jalali', { y: +m[1], m: +m[2], d: +m[3] });
}
/** نسخه‌ی متنی جلالی (ستون قدیمی orders.date که برای سازگاری نگه داشته شده است) */
export const isoToJalaliStr = (iso: string) => formatDate(iso, 'jalali', 'en', 'full');

// ---------- دامنه‌ی چند روزه برای نمودار ----------
export function eachDay(from: string, to: string): string[] { const out: string[] = []; for (let d = from; d <= to && out.length < 4000; d = addDays(d, 1)) out.push(d); return out; }

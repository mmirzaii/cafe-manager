// آماده‌سازی داده‌ی نمودارها: پر کردن روزهای بدون فروش و ساخت برچسب تاریخ (خالص و قابل تست)
import { addDays, diffDays, eachDay, formatDate, Calendar, Lang } from './dates';
export interface DayRow { day: string; n: number; rev: number; cost: number; disc: number; }
export interface Point { day: string; label: string; full: string; rev: number; cost: number; }
/** برای بازه‌های تا maxDays روز، روزهای بدون فروش با صفر پر می‌شوند تا محور زمان پیوسته باشد (مرز ماه و سال درست می‌ماند) */
export function toSeries(rows: DayRow[], from: string, to: string, cal: Calendar, lang: Lang, maxDays = 92): Point[] {
  const by = new Map(rows.map(r => [r.day, r])); const span = diffDays(from, to) + 1;
  const days = span > 0 && span <= maxDays ? eachDay(from, to) : rows.map(r => r.day);
  return days.map(day => ({ day, label: formatDate(day, cal, lang, 'compact'), full: formatDate(day, cal, lang, 'full'), rev: by.get(day)?.rev ?? 0, cost: by.get(day)?.cost ?? 0 }));
}
export const lastDaysRange = (today: string, n: number): [string, string] => [addDays(today, -(n - 1)), today];

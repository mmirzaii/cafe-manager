// منطق خالص ساعت (قالب ۲۴ساعته‌ی برنامه): «HH:mm». هیچ وابستگی به منطقه‌ی زمانی ندارد؛ ترکیب با روز در dates.ts (tsOfIso) انجام می‌شود.
export interface HM { h: number; m: number; }
export const HOURS: readonly number[] = Array.from({ length: 24 }, (_, i) => i);
/** گزینه‌های سریع دقیقه (۰، ۵، … ۵۵) */
export const MINUTE_QUICK: readonly number[] = Array.from({ length: 12 }, (_, i) => i * 5);
const p2 = (n: number) => String(n).padStart(2, '0');
export const formatHm = ({ h, m }: HM) => `${p2(h)}:${p2(m)}`;
export function parseHm(s: string): HM | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s).trim()); if (!m) return null; const h = +m[1], mi = +m[2];
  return h >= 0 && h <= 23 && mi >= 0 && mi <= 59 ? { h, m: mi } : null;
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.trunc(n)));
export const setHour = (t: HM, h: number): HM => ({ h: clamp(h, 0, 23), m: t.m });
export const setMinute = (t: HM, m: number): HM => ({ h: t.h, m: clamp(m, 0, 59) });
/** یک‌دقیقه جلو/عقب؛ در همان ساعت می‌چرخد (۵۹ → ۰۰) و ساعت (و در نتیجه روز) را عوض نمی‌کند */
export const stepMinute = (t: HM, delta: number): HM => ({ h: t.h, m: (((t.m + delta) % 60) + 60) % 60 });

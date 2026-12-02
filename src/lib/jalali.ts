export function toJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; let jy;
  if (gy > 1600) { jy = 979; gy -= 1600; } else { jy = 0; gy -= 621; }
  const gy2 = gm > 2 ? gy + 1 : gy;
  let d = 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + g[gm - 1];
  jy += 33 * Math.floor(d / 12053); d %= 12053; jy += 4 * Math.floor(d / 1461); d %= 1461;
  if (d > 365) { jy += Math.floor((d - 1) / 365); d = (d - 1) % 365; }
  const jm = d < 186 ? 1 + Math.floor(d / 31) : 7 + Math.floor((d - 186) / 30);
  const jd = 1 + (d < 186 ? d % 31 : (d - 186) % 30);
  return [jy, jm, jd];
}
const p2 = (n: number) => String(n).padStart(2, '0');
export const jStr = (d: Date) => { const [y, m, dd] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()); return `${y}/${p2(m)}/${p2(dd)}`; };
export const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
export const monthRange = (y: number, m: number): [string, string] => [`${y}/${p2(m)}/01`, `${y}/${p2(m)}/31`];
export const faDate = (s: string) => s.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
/** تاریخ جلالی → میلادی */
export function toGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  jy += 1595;
  let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097); days %= 146097;
  if (days > 36524) { days--; gy += 100 * Math.floor(days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const sal = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0; while (gm < 13 && gd > sal[gm]) { gd -= sal[gm]; gm++; }
  return [gy, gm, gd];
}
/** «۱۴۰۵/۰۲/۰۳» یا «1405/02/03» → [y,m,d] (یا null) */
export const parseJ = (s: string): [number, number, number] | null => {
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(String(s).replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).trim());
  return m ? [+m[1], +m[2], +m[3]] : null;
};
/** تاریخ جلالی + ساعت (به‌وقت محلی) → timestamp میلی‌ثانیه؛ برای تاریخ نامعتبر null */
export const jToTs = (s: string, hh = 12, mm = 0): number | null => {
  const j = parseJ(s); if (!j) return null; const [gy, gm, gd] = toGregorian(...j); return new Date(gy, gm - 1, gd, hh, mm, 0, 0).getTime();
};
export const hhmm = (ts: number) => { const d = new Date(ts); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };

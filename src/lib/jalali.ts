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

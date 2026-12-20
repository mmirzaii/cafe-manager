// دقت اعشاری مبلغ‌ها (فقط پول، نه مقدار یا تبدیل واحد). هر ارز تعداد رقم اعشار مخصوص خود را دارد (currency.ts ← decimals).
/** دقت داخلی محاسبه (هزینه‌ی واحد، مصرف دستور پخت، نرخ‌ها): ۶ رقم اعشار؛ فقط برای حذف خطای ممیز شناور، نه گرد‌کردن به ارز */
export const INTERNAL_DP = 6;
export const EPS = 2e-6;
/** گرد‌کردن به dp رقم اعشار بدون خطای ممیز شناور (مثلاً 1.005 → 1.01). dp=0 دقیقاً همان Math.round قبلی است */
export function roundTo(n: number, dp: number): number {
  if (!Number.isFinite(n)) return n;
  if (dp <= 0) return Math.round(n);
  const s = String(n);
  if (/e/i.test(s)) { const f = 10 ** dp; return Math.round(n * f) / f; }
  return Number(Math.round(Number(s + 'e' + dp)) + 'e-' + dp);
}
/** آیا مقدار ذخیره‌شده، گردشده‌ی مقدار دقیق به ۰ تا ۶ رقم اعشار است؟ (ارز هنگام ذخیره‌سازی مبلغ‌ها ممکن بوده فرق کند، پس هر دقتی پذیرفته می‌شود) */
export const matchesRounding = (stored: number, exact: number) => { for (let d = 0; d <= INTERNAL_DP; d++) if (nearly(stored, roundTo(exact, d))) return true; return false; };
/** برابری مبلغ‌ها با تحمل خطای ممیز شناور (برای اعتبارسنجی جمع‌ها) */
export const nearly = (a: number, b: number) => Math.abs(a - b) <= EPS;   // تحمل مطلق (نه نسبی)؛ تا اختلاف ۱ واحد پول در مبلغ‌های بزرگ هم تشخیص داده شود

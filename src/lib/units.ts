// g: m=جرم v=حجم c=شمارشی ؛ f = ضریب نسبت به واحد پایه‌ی همان گروه (جرم: گرم ، حجم: میلی‌لیتر)
// جرم متریک:  1 کیلوگرم = 1000 گرم                      جرم امپریال:  1 پوند (lb) = 16 اونس (oz)
// ضریب‌های امپریال دقیق‌اند (تعریف بین‌المللی): 1 lb = 453.59237 g  و  1 oz = 28.349523125 g (= 453.59237 / 16)
// اونس این‌جا «اونس وزنی» است، نه اونس مایع (fl oz) که جزو این برنامه نیست.
// حجم: 1 لیتر = 1000 میلی‌لیتر ؛ شمارشی: بسته → عدد (به اندازه «تعداد داخل بسته») ، عدد مستقل و بدون زیرمجموعه
import { roundTo } from './precision';
export const LB_IN_G = 453.59237, OZ_IN_G = 28.349523125;
export const UNITS = {
  kg: { g: 'm', f: 1000, sys: 'metric' }, g: { g: 'm', f: 1, sys: 'metric' },
  lb: { g: 'm', f: LB_IN_G, sys: 'imperial' }, oz: { g: 'm', f: OZ_IN_G, sys: 'imperial' },
  L: { g: 'v', f: 1000, sys: 'metric' }, ml: { g: 'v', f: 1, sys: 'metric' },
  pack: { g: 'c', f: 1, sys: 'count' }, piece: { g: 'c', f: 1, sys: 'count' },
} as const;
export type U = keyof typeof UNITS;
export const isUnit = (u: any): u is U => typeof u === 'string' && Object.prototype.hasOwnProperty.call(UNITS, u);

/** مشخصات خرید یک ماده/مورد جانبی: «price» تومان برای «qty» واحد «unit» (و اگر واحد بسته بود، «pack_size» عدد داخل هر بسته) */
export interface Spec { price: number; qty: number; unit: U; pack_size?: number | null; }

/** واحدهایی که می‌شود برای مصرف یک آیتم با واحد خرید «a» استفاده کرد */
export const compatible = (a: U, b: U) => {
  if (UNITS[a].g !== UNITS[b].g) return false;
  if (UNITS[a].g !== 'c') return true;
  return a === 'pack' ? true : b === 'piece';   // بسته ← بسته یا عدد ؛ عدد ← فقط عدد
};
export const compatibleUnits = (a: U) => (Object.keys(UNITS) as U[]).filter(u => compatible(a, u));

/** کوچک‌ترین واحد هم‌سامانه (برای «قیمت هر …»): kg/g ← گرم ، lb/oz ← اونس ، L/ml ← میلی‌لیتر ، بسته/عدد ← عدد */
export const baseUnit = (u: U): U => (UNITS[u].g === 'm' ? (UNITS[u].sys === 'imperial' ? 'oz' : 'g') : UNITS[u].g === 'v' ? 'ml' : 'piece');

export const validPackSize = (n: any) => typeof n === 'number' && Number.isInteger(n) && n > 0;
/** آیا مشخصات کامل است؟ (واحد «بسته» بدون تعداد داخل بسته ناقص است) */
export const specComplete = (s: Spec) => s.qty > 0 && (s.unit !== 'pack' || validPackSize(s.pack_size));

/** هزینه‌ی هر «واحد پایه» و ضریب واحد مصرف نسبت به پایه؛ اگر محاسبه ممکن نباشد null (هیچ مقدار حدسی ساخته نمی‌شود) */
function parts(s: Spec, useUnit: U): { base: number; f: number } | null {
  if (!(s.qty > 0) || !(s.price >= 0) || !compatible(s.unit, useUnit)) return null;
  if (s.unit === 'pack') {
    if (useUnit === 'pack') return { base: s.price / s.qty, f: 1 };          // قیمت هر بسته؛ نیازی به تعداد داخل بسته نیست
    if (!validPackSize(s.pack_size)) return null;                            // مصرف «عدد» از بسته‌ای که تعدادش معلوم نیست
    return { base: s.price / (s.qty * (s.pack_size as number)), f: 1 };
  }
  return { base: s.price / (s.qty * UNITS[s.unit].f), f: UNITS[useUnit].f };   // دقیقاً هم‌ترتیب با فرمول نسخه 1.0.0
}
/** هزینه‌ی یک واحد از «useUnit» */
export const unitRate = (s: Spec, useUnit: U): number | null => { const p = parts(s, useUnit); return p ? p.base * p.f : null; };
/** قیمت هر کوچک‌ترین واحد (گرم / میلی‌لیتر / عدد) */
export const costPerBase = (s: Spec): number | null => unitRate(s, baseUnit(s.unit));
/** هزینه‌ی مصرف؛ به dp رقم اعشار پول گرد می‌شود (پیش‌فرض ۰ = صحیح مثل قبل). dp فقط به پول مربوط است نه مقدار/تبدیل واحد */
export const lineCost = (s: Spec, qty: number, u: U, dp = 0): number | null => { const p = parts(s, u); return p ? roundTo(p.base * qty * p.f, dp) : null; };

// g: m=جرم v=حجم c=شمارشی
// ساختار واحدها:  کیلوگرم → گرم ،  لیتر → میلی‌لیتر ،  بسته → عدد (به اندازه «تعداد داخل بسته») ،  عدد → مستقل و بدون زیرمجموعه
export const UNITS = {
  kg: { l: 'کیلوگرم', g: 'm', f: 1000 }, g: { l: 'گرم', g: 'm', f: 1 },
  L: { l: 'لیتر', g: 'v', f: 1000 }, ml: { l: 'میلی‌لیتر', g: 'v', f: 1 },
  pack: { l: 'بسته', g: 'c', f: 1 }, piece: { l: 'عدد', g: 'c', f: 1 },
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

/** نام کوچک‌ترین واحد (برای نمایش «قیمت هر …») */
export const baseLabel = (u: U) => UNITS[u].g === 'm' ? 'گرم' : UNITS[u].g === 'v' ? 'میلی‌لیتر' : u === 'pack' ? 'عدد' : 'عدد';
export const baseUnit = (u: U): U => UNITS[u].g === 'm' ? 'g' : UNITS[u].g === 'v' ? 'ml' : 'piece';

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
export const lineCost = (s: Spec, qty: number, u: U): number | null => { const p = parts(s, u); return p ? Math.round(p.base * qty * p.f) : null; };

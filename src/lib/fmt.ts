// قالب‌بندی عدد (مرکزی). ارقام و جداکننده‌ها از زبان فعلی برنامه می‌آیند: فارسی ← «۱٬۲۳۴»، انگلیسی ← «1,234»
import { getLang, getCurrency } from '../i18n'; import { withCurrency } from './currency';
const loc = () => (getLang() === 'fa' ? 'fa-IR' : 'en-US');
/** عدد صحیح (گرد‌شده) با جداکننده‌ی سه‌رقمی */
export const nf = (n: number) => Math.round(n || 0).toLocaleString(loc());
/** مبلغ با ارز انتخابی. فقط نمایش است: عدد همان عدد ذخیره‌شده است (گرد به صحیح مثل قبل) و هیچ تبدیل نرخی انجام نمی‌شود */
export const money = (n: number) => withCurrency(nf(n), getCurrency(), getLang());
/** عدد با حداکثر دو رقم اعشار */
export const nd = (n: number) => (n || 0).toLocaleString(loc(), { maximumFractionDigits: 2 });
/** ارقام فارسی/عربی → انگلیسی (۱ به ۱، طول رشته عوض نمی‌شود) */
export const enDigits = (s: string) => s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
/** رشته (با ارقام فارسی/انگلیسی و جداکننده‌ها) → عدد؛ برای رشته‌ی خالی/نامعتبر NaN */
export const num = (s: string | number) => {
  const t = enDigits(String(s)).replace(/[٬,،\s]/g, '').replace(/[٫/]/g, '.');
  return t === '' ? NaN : Number(t);
};

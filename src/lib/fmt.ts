// قالب‌بندی عدد (مرکزی). ارقام و جداکننده‌ها از زبان فعلی برنامه می‌آیند: فارسی ← «۱٬۲۳۴»، انگلیسی ← «1,234»
import { getLang, getCurrency } from '../i18n'; import { withCurrency, decimalsOf } from './currency'; import { roundTo } from './precision';
const loc = () => (getLang() === 'fa' ? 'fa-IR' : 'en-US');
/** عدد صحیح (گرد‌شده) با جداکننده‌ی سه‌رقمی */
export const nf = (n: number) => Math.round(n || 0).toLocaleString(loc());
/** مبلغ با ارز انتخابی. فقط نمایش است: عدد همان عدد ذخیره‌شده است (گرد به صحیح مثل قبل) و هیچ تبدیل نرخی انجام نمی‌شود */
/** رقم اعشار مبلغ برای ارز انتخابی (تومان/ین: ۰ ، بقیه: ۲) */
export const moneyDecimals = () => decimalsOf(getCurrency());
export const money = (n: number) => {
  const dp = moneyDecimals(); if (dp === 0) return withCurrency(nf(n), getCurrency(), getLang());
  const r = roundTo(n || 0, dp); return withCurrency((r === 0 ? 0 : r).toLocaleString(loc(), { minimumFractionDigits: dp, maximumFractionDigits: dp }), getCurrency(), getLang());
};
/** نرخ واحد (قیمت هر گرم/میلی‌لیتر/عدد/اونس…): ارزهای اعشاری تا ۴ رقم (حداقل به اندازه‌ی ارز)، مثلاً $0.10 و $0.0938؛ تومان/ین صحیح مثل قبل */
export const moneyRate = (n: number) => {
  const dp = moneyDecimals(); if (dp === 0) return money(n);
  const r = roundTo(n || 0, 4); return withCurrency((r === 0 ? 0 : r).toLocaleString(loc(), { minimumFractionDigits: dp, maximumFractionDigits: Math.max(dp, 4) }), getCurrency(), getLang());
};
/** عدد با حداکثر دو رقم اعشار */
export const nd = (n: number) => (n || 0).toLocaleString(loc(), { maximumFractionDigits: 2 });
/** ارقام فارسی/عربی → انگلیسی (۱ به ۱، طول رشته عوض نمی‌شود) */
export const enDigits = (s: string) => s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
/** رشته (با ارقام فارسی/انگلیسی و جداکننده‌ها) → عدد؛ برای رشته‌ی خالی/نامعتبر NaN */
export const num = (s: string | number) => {
  const t = enDigits(String(s)).replace(/[٬,،\s]/g, '').replace(/[٫/]/g, '.');
  return t === '' ? NaN : Number(t);
};

// ★ فهرست مرکزی ارزها و قالب‌بندی مبلغ. افزودن ارز جدید: یک خط در CURRENCIES + نام آن در i18n/fa.ts و en.ts (کلید currency.<CODE>)
// قاعده‌ی مهم: انتخاب ارز «فقط نمایشی» است؛ عدد ذخیره‌شده و محاسبه‌ها هیچ‌وقت تبدیل نمی‌شوند (بدون نرخ تبدیل، بدون اینترنت).
// IRT کد داخلی برنامه برای «تومان» است (ریال و ضرب/تقسیم بر ۱۰ در کار نیست).
import type { Lang } from '../i18n/names'; import { CURRENCY_SYMBOLS } from '../i18n/currencySymbols';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'IRT' | 'AED' | 'TRY' | 'CAD' | 'AUD' | 'CHF' | 'JPY';
export interface Currency {
  code: CurrencyCode;
  /** نماد (برای تومان: متن بر حسب زبان) */
  symbol: string | Record<Lang, string>;
  /** تعداد رقم اعشار مبلغ (کوچک‌ترین واحد پول): تومان و ین صفر، بقیه دو رقم */
  decimals: number;
  /** جای نماد نسبت به عدد */
  position: 'before' | 'after';
  /** بین نماد و عدد فاصله باشد؟ (مثل «CHF 1,234») */
  space: boolean;
}
export const CURRENCIES: readonly Currency[] = [
  { code: 'USD', symbol: '$', decimals: 2, position: 'before', space: false },
  { code: 'EUR', symbol: '€', decimals: 2, position: 'before', space: false },
  { code: 'GBP', symbol: '£', decimals: 2, position: 'before', space: false },
  { code: 'IRT', symbol: CURRENCY_SYMBOLS.IRT, decimals: 0, position: 'after', space: true },
  { code: 'AED', symbol: CURRENCY_SYMBOLS.AED, decimals: 2, position: 'after', space: true },
  { code: 'TRY', symbol: '₺', decimals: 2, position: 'before', space: false },
  { code: 'CAD', symbol: 'C$', decimals: 2, position: 'before', space: false },
  { code: 'AUD', symbol: 'A$', decimals: 2, position: 'before', space: false },
  { code: 'CHF', symbol: 'CHF', decimals: 2, position: 'before', space: true },
  { code: 'JPY', symbol: '¥', decimals: 0, position: 'before', space: false },
];
/** پیش‌فرض نصب تازه */
export const DEFAULT_CURRENCY: CurrencyCode = 'USD';
/** رفتار نسخه‌های قبلی: همه‌ی مبلغ‌ها تومان بودند */
export const LEGACY_CURRENCY: CurrencyCode = 'IRT';
export const isCurrency = (v: unknown): v is CurrencyCode => typeof v === 'string' && CURRENCIES.some(c => c.code === v);
export const currencyOf = (code: CurrencyCode): Currency => CURRENCIES.find(c => c.code === code) ?? CURRENCIES.find(c => c.code === DEFAULT_CURRENCY)!;
export const decimalsOf = (code: CurrencyCode): number => currencyOf(code).decimals;
export const symbolOf = (code: CurrencyCode, lang: Lang): string => { const s = currencyOf(code).symbol; return typeof s === 'string' ? s : s[lang]; };

const FSI = '\u2068', PDI = '\u2069';
/** عدد فرمت‌شده‌ی `digits` (ارقام و جداکننده طبق زبان) + نماد ارز؛ داخل ایزوله‌ی جهت (FSI…PDI) تا در متن راست‌به‌چپ/چپ‌به‌راست جابه‌جا نشود */
export function withCurrency(digits: string, code: CurrencyCode, lang: Lang): string {
  const c = currencyOf(code), sym = symbolOf(code, lang), gap = c.space ? ' ' : '';
  if (c.position === 'after') return FSI + digits + gap + sym + PDI;
  const m = /^([\u200e\u200f]*[-\u2212]?)(.*)$/s.exec(digits)!;      // علامت منفی قبل از نماد: «-$1,234» نه «$-1,234»
  return FSI + m[1] + sym + gap + m[2] + PDI;
}
/** حذف نویسه‌های ایزوله (برای مقایسه/تست) */
export const stripIsolates = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '');

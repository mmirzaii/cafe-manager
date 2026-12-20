// سامانه‌ی ترجمه‌ی مرکزی: t('کلید', {پارامتر}) با زبان فعلی. متن‌ها فقط در fa.ts و en.ts هستند (تست‌ها کامل‌بودن و نبودن متن فارسی در بقیه‌ی کد را بررسی می‌کنند).
import { fa } from './fa'; import { en } from './en'; import type { Lang } from './names'; import { AppError } from '../lib/errors'; import { CurrencyCode, DEFAULT_CURRENCY, symbolOf } from '../lib/currency';
export type { Lang };
export type TKey = keyof typeof fa;
const DICTS: Record<Lang, Record<TKey, string>> = { fa, en };
let current: Lang = 'en';   // پیش‌فرض نصب تازه؛ بعد از بارگذاری تنظیمات، زبان ذخیره‌شده‌ی کاربر اعمال می‌شود
export const setLang = (l: Lang) => { current = l; };
let currentCurrency: CurrencyCode = DEFAULT_CURRENCY;   // ارز انتخابی (فقط نمایشی)؛ SettingsProvider بعد از بارگذاری تنظیمات مقدار ذخیره‌شده را اعمال می‌کند
export const setCurrency = (c: CurrencyCode) => { currentCurrency = c; };
export const getCurrency = (): CurrencyCode => currentCurrency;
export const getLang = (): Lang => current;
export const dirOf = (l: Lang) => (l === 'fa' ? 'rtl' : 'ltr');
export type Params = Record<string, string | number>;
export function t(key: TKey, params?: Params, lang: Lang = current): string {
  const s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  const all: Params = { currency: symbolOf(currentCurrency, lang), ...params };   // {currency} همیشه در دسترس است (نماد ارز انتخابی؛ برای تومان «تومان»/«Toman»)
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in all ? String(all[k]) : m));
}
/** متن خطا برای نمایش به کاربر. AppError با زبان فعلی ترجمه می‌شود؛ پارامتر «@کلید» خودش ترجمه می‌شود */
export function errText(e: unknown, lang: Lang = current): string {
  if (e instanceof AppError) {
    const params: Params = {}; for (const [k, v] of Object.entries(e.params)) params[k] = typeof v === 'string' && v.startsWith('@') ? t(v.slice(1) as TKey, undefined, lang) : v;
    return t(e.key as TKey, params, lang);
  }
  return e instanceof Error ? e.message : String(e);
}
export const unitLabel = (u: string) => t(`unit.${u}` as TKey);

import { createContext, useCallback, useContext, useMemo, useState, ReactNode, useLayoutEffect } from 'react';
import { Settings, DEFAULT_SETTINGS } from './lib/settings'; import { saveSettings } from './lib/db';
import { setLang, setCurrency, dirOf, Lang } from './i18n'; import type { CurrencyCode } from './lib/currency'; import { applyTheme } from './theme/theme';
import { Calendar, formatDate, DateStyle } from './lib/dates';
interface Ctx extends Settings { dir: 'rtl' | 'ltr'; setLanguage: (l: Lang) => void; setCalendar: (c: Calendar) => void; setCurrencyCode: (c: CurrencyCode) => void; date: (iso: string, style?: DateStyle) => string; }
const SettingsCtx = createContext<Ctx>(null as any);
export const useSettings = () => useContext(SettingsCtx);

/** زبان را هم‌زمان (قبل از اولین رندر) روی ماژول ترجمه، جهت صفحه و تایپوگرافی اعمال می‌کند */
export function applyLanguage(lang: Lang, currency?: CurrencyCode) {
  setLang(lang); if (currency) setCurrency(currency); const el = document.documentElement; el.lang = lang; el.dir = dirOf(lang); applyTheme(lang);
}
/** تنظیمات را نگه می‌دارد، در دیتابیس ذخیره می‌کند و با تغییر زبان یا تقویم همه‌ی صفحه‌ها فوراً دوباره رندر می‌شوند (بدون راه‌اندازی مجدد و بدون از دست رفتن صفحه‌ی فعلی) */
export function SettingsProvider({ initial = DEFAULT_SETTINGS, children }: { initial?: Settings; children: ReactNode }) {
  const [s, setS] = useState<Settings>(initial); applyLanguageOnce(s.lang, s.currency);
  useLayoutEffect(() => { applyLanguage(s.lang, s.currency); }, [s.lang, s.currency]);
  const update = useCallback((patch: Partial<Settings>) => { setS(prev => { const next = { ...prev, ...patch }; applyLanguage(next.lang, next.currency); saveSettings(next).catch(() => {}); return next; }); }, []);
  const value = useMemo<Ctx>(() => ({ ...s, dir: dirOf(s.lang), setLanguage: lang => update({ lang }), setCalendar: calendar => update({ calendar }), setCurrencyCode: currency => update({ currency }), date: (iso, style) => formatDate(iso, s.calendar, s.lang, style) }), [s, update]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
let applied = '';
function applyLanguageOnce(l: Lang, c: CurrencyCode) { if (applied !== l + c) { applied = l + c; applyLanguage(l, c); } }

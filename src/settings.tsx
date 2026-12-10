import { createContext, useCallback, useContext, useMemo, useState, ReactNode, useLayoutEffect } from 'react';
import { Settings, DEFAULT_SETTINGS } from './lib/settings'; import { saveSettings } from './lib/db';
import { setLang, dirOf, Lang } from './i18n'; import { applyTheme } from './theme/theme';
import { Calendar, formatDate, DateStyle } from './lib/dates';
interface Ctx extends Settings { dir: 'rtl' | 'ltr'; setLanguage: (l: Lang) => void; setCalendar: (c: Calendar) => void; date: (iso: string, style?: DateStyle) => string; }
const SettingsCtx = createContext<Ctx>(null as any);
export const useSettings = () => useContext(SettingsCtx);

/** زبان را هم‌زمان (قبل از اولین رندر) روی ماژول ترجمه، جهت صفحه و تایپوگرافی اعمال می‌کند */
export function applyLanguage(lang: Lang) {
  setLang(lang); const el = document.documentElement; el.lang = lang; el.dir = dirOf(lang); applyTheme(lang);
}
/** تنظیمات را نگه می‌دارد، در دیتابیس ذخیره می‌کند و با تغییر زبان یا تقویم همه‌ی صفحه‌ها فوراً دوباره رندر می‌شوند (بدون راه‌اندازی مجدد و بدون از دست رفتن صفحه‌ی فعلی) */
export function SettingsProvider({ initial = DEFAULT_SETTINGS, children }: { initial?: Settings; children: ReactNode }) {
  const [s, setS] = useState<Settings>(initial); applyLanguageOnce(s.lang);
  useLayoutEffect(() => { applyLanguage(s.lang); }, [s.lang]);
  const update = useCallback((patch: Partial<Settings>) => { setS(prev => { const next = { ...prev, ...patch }; applyLanguage(next.lang); saveSettings(next).catch(() => {}); return next; }); }, []);
  const value = useMemo<Ctx>(() => ({ ...s, dir: dirOf(s.lang), setLanguage: lang => update({ lang }), setCalendar: calendar => update({ calendar }), date: (iso, style) => formatDate(iso, s.calendar, s.lang, style) }), [s, update]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
let applied: Lang | null = null;
function applyLanguageOnce(l: Lang) { if (applied !== l) { applied = l; applyLanguage(l); } }

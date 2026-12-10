// تنظیمات برنامه (زبان و تقویم). ذخیره در جدول meta (همراه با همان دیتابیس)؛ پیش‌فرض‌ها همان رفتار نسخه 1.1.0 هستند.
import { Calendar, Lang } from './dates';
export interface Settings { lang: Lang; calendar: Calendar; }
export const DEFAULT_SETTINGS: Settings = { lang: 'fa', calendar: 'jalali' };
export const SETTING_KEYS = { lang: 'setting.lang', calendar: 'setting.calendar' } as const;
export const isLang = (v: any): v is Lang => v === 'fa' || v === 'en';
export const isCalendar = (v: any): v is Calendar => v === 'jalali' || v === 'gregorian';
/** مقدار نامعتبر یا ناموجود ← پیش‌فرض */
export const sanitizeSettings = (raw: { lang?: any; calendar?: any } | null | undefined): Settings => ({
  lang: isLang(raw?.lang) ? raw!.lang : DEFAULT_SETTINGS.lang, calendar: isCalendar(raw?.calendar) ? raw!.calendar : DEFAULT_SETTINGS.calendar });

export interface SettingStmt { statement: string; values: any[]; }
/** دستورهای ذخیره‌ی تنظیمات در جدول meta */
export const settingStmts = (s: Settings): SettingStmt[] => [
  { statement: 'INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)', values: [SETTING_KEYS.lang, s.lang] },
  { statement: 'INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)', values: [SETTING_KEYS.calendar, s.calendar] }];
export const SETTINGS_SELECT = 'SELECT key,value FROM meta WHERE key IN (?,?)';
export const SETTINGS_PARAMS = [SETTING_KEYS.lang, SETTING_KEYS.calendar];
/** ردیف‌های meta ← تنظیمات (مقدار ناموجود/نامعتبر ← پیش‌فرض) */
export const settingsFromRows = (rows: { key: string; value: string }[]): Settings => {
  const g = (k: string) => rows.find(r => r.key === k)?.value; return sanitizeSettings({ lang: g(SETTING_KEYS.lang), calendar: g(SETTING_KEYS.calendar) });
};

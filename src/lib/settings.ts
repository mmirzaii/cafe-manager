// تنظیمات برنامه (زبان، تقویم، واحد پول). ذخیره در جدول meta (همراه با همان دیتابیس).
// دو مجموعه‌ی پیش‌فرض: نصب تازه ← انگلیسی + میلادی + دلار ؛ نصب موجود (ارتقا از نسخه‌هایی که تنظیمی ذخیره نکرده‌اند) ← همان رفتار قبلی:
// فارسی + شمسی + تومان. ارز فقط برچسب نمایش است و هیچ عددی را تغییر نمی‌دهد.
import { Calendar, Lang } from './dates';
import { CurrencyCode, DEFAULT_CURRENCY, LEGACY_CURRENCY, isCurrency } from './currency';
export interface Settings { lang: Lang; calendar: Calendar; currency: CurrencyCode; }
/** پیش‌فرض نصب تازه */
export const DEFAULT_SETTINGS: Settings = { lang: 'en', calendar: 'gregorian', currency: DEFAULT_CURRENCY };
/** رفتار نسخه‌های قبلی؛ فقط برای کاربرانی که از قبل برنامه را داشته‌اند و آن تنظیم را ذخیره نکرده‌اند */
export const LEGACY_SETTINGS: Settings = { lang: 'fa', calendar: 'jalali', currency: LEGACY_CURRENCY };
export const SETTING_KEYS = { lang: 'setting.lang', calendar: 'setting.calendar', currency: 'setting.currency' } as const;
export const isLang = (v: any): v is Lang => v === 'fa' || v === 'en';
export const isCalendar = (v: any): v is Calendar => v === 'jalali' || v === 'gregorian';
/** مقدار نامعتبر یا ناموجود ← پیش‌فرض نصب تازه */
export const sanitizeSettings = (raw: { lang?: any; calendar?: any; currency?: any } | null | undefined): Settings => ({
  lang: isLang(raw?.lang) ? raw!.lang : DEFAULT_SETTINGS.lang, calendar: isCalendar(raw?.calendar) ? raw!.calendar : DEFAULT_SETTINGS.calendar, currency: isCurrency(raw?.currency) ? raw!.currency : DEFAULT_SETTINGS.currency });

export interface SettingStmt { statement: string; values: any[]; }
const stmt = (key: string, value: string): SettingStmt => ({ statement: 'INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)', values: [key, value] });
/** دستورهای ذخیره‌ی تنظیمات در جدول meta */
export const settingStmts = (s: Settings): SettingStmt[] => [stmt(SETTING_KEYS.lang, s.lang), stmt(SETTING_KEYS.calendar, s.calendar), stmt(SETTING_KEYS.currency, s.currency)];
export const SETTINGS_SELECT = 'SELECT key,value FROM meta WHERE key IN (?,?,?)';
export const SETTINGS_PARAMS = [SETTING_KEYS.lang, SETTING_KEYS.calendar, SETTING_KEYS.currency];
/** ردیف‌های meta ← تنظیمات (مقدار ناموجود/نامعتبر ← پیش‌فرض) */
export const settingsFromRows = (rows: { key: string; value: string }[]): Settings => {
  const g = (k: string) => rows.find(r => r.key === k)?.value; return sanitizeSettings({ lang: g(SETTING_KEYS.lang), calendar: g(SETTING_KEYS.calendar), currency: g(SETTING_KEYS.currency) });
};
/** نصب تازه یا موجود؟ نصب موجود = دیتابیس از قبل جدول مواد اولیه داشته (قبل از هر ساخت جدول بررسی می‌شود) */
export const EXISTING_INSTALL_SQL = "SELECT 1 FROM sqlite_master WHERE type='table' AND name='ingredients'";
/**
 * تنظیمات اولیه: مقدار معتبر ذخیره‌شده‌ی کاربر هرگز عوض نمی‌شود؛ فقط مقدار ناموجود/نامعتبر با پیش‌فرضِ نوع نصب پر می‌شود
 * و همان لحظه ذخیره می‌شود. نصب موجود ← تومان (مبلغ‌های قبلی هیچ‌وقت خودکار «دلار» نمی‌شوند)؛ نصب تازه ← دلار.
 */
export function resolveSettings(rows: { key: string; value: string }[], existingInstall: boolean): { settings: Settings; toWrite: SettingStmt[] } {
  const def = existingInstall ? LEGACY_SETTINGS : DEFAULT_SETTINGS; const g = (k: string) => rows.find(r => r.key === k)?.value;
  const lang = isLang(g(SETTING_KEYS.lang)) ? (g(SETTING_KEYS.lang) as Lang) : null, calendar = isCalendar(g(SETTING_KEYS.calendar)) ? (g(SETTING_KEYS.calendar) as Calendar) : null;
  const currency = isCurrency(g(SETTING_KEYS.currency)) ? (g(SETTING_KEYS.currency) as CurrencyCode) : null;
  const settings: Settings = { lang: lang ?? def.lang, calendar: calendar ?? def.calendar, currency: currency ?? def.currency };
  const all = settingStmts(settings); const toWrite = all.filter((_, i) => [lang, calendar, currency][i] === null);
  return { settings, toWrite };
}

/** ذخیره‌ی فقط تنظیم‌های موجود (برای بازیابی پشتیبان: تنظیمی که در فایل نبود عوض نمی‌شود) */
export const restoredSettingStmts = (p: Partial<Settings>): SettingStmt[] => [
  ...(p.lang ? [stmt(SETTING_KEYS.lang, p.lang)] : []), ...(p.calendar ? [stmt(SETTING_KEYS.calendar, p.calendar)] : []), ...(p.currency ? [stmt(SETTING_KEYS.currency, p.currency)] : [])];

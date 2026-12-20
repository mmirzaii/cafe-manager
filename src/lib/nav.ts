// وضعیت ناوبری: تب فعال + باز/بسته بودن تنظیمات (خالص و قابل تست)
export interface NavState { tab: string; settingsOpen: boolean; }
export const initialNav: NavState = { tab: 'home', settingsOpen: false };
/** آیکون چرخ‌دنده: باز است ← می‌بندد و به همان صفحه‌ی قبلی برمی‌گردد؛ بسته است ← باز می‌کند (تب فعال عوض نمی‌شود) */
export const toggleSettings = (s: NavState): NavState => ({ ...s, settingsOpen: !s.settingsOpen });
/** انتخاب یکی از تب‌های پایین (تنظیمات اگر باز بود بسته می‌شود) */
export const selectTab = (_: NavState, tab: string): NavState => ({ tab, settingsOpen: false });
/** رنگ آیکون/برچسب‌های ناوبری؛ هم تب‌های پایین و هم چرخ‌دنده از همین تعریف (و رنگ‌های تم) استفاده می‌کنند */
export const navTone = (active: boolean) => (active ? 'text-primary font-bold' : 'text-muted');
export const navStroke = (active: boolean) => (active ? 2.4 : 2);

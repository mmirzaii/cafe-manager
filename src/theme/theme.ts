// ★ تنها فایل تنظیم ظاهر برنامه: رنگ‌ها، تایپوگرافی (جدا برای فارسی و انگلیسی)، گردی گوشه‌ها، سایه
import type { Lang } from '../i18n/names';
export interface Typography { family: string; size: string; lineHeight: string; boldWeight: number; }
export const theme = {
  colors: {
    primary: '#3a2f2a', secondary: '#92987d', accent: '#d9822b',
    bg: '#faf6f1', surface: '#ffffff', ink: '#2b1d14', muted: '#7a6b5e', line: '#eadfd3',
    success: '#2f8f5b', warning: '#d9a21b', error: '#c0392b',
  },
  // تایپوگرافی هر زبان. بزرگ‌تر کردن size ← همه‌ی نوشته‌ها بزرگ‌تر می‌شوند
  typography: {
    fa: { family: "shabnam, Tahoma, sans-serif", size: '16px', lineHeight: '1.65', boldWeight: 700 },
    en: { family: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", size: '15.5px', lineHeight: '1.5', boldWeight: 600 },
  } as Record<Lang, Typography>,
  radius: { card: '18px', btn: '14px' },
  shadow: { card: '0 2px 10px rgba(60,35,15,.08)' },
  touch: '44px',   // حداقل ارتفاع اجزای قابل لمس
};
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' ');
/** رنگ‌ها و تایپوگرافی زبان را روی صفحه اعمال می‌کند؛ با تغییر زبان دوباره صدا زده می‌شود */
export function applyTheme(lang: Lang = 'fa', root: HTMLElement = document.documentElement) {
  const s = root.style, ty = theme.typography[lang];
  Object.entries(theme.colors).forEach(([k, v]) => s.setProperty(`--c-${k}`, rgb(v)));
  s.setProperty('--font', ty.family); s.setProperty('--lh', ty.lineHeight); s.setProperty('--bold', String(ty.boldWeight)); s.fontSize = ty.size;
  s.setProperty('--r-card', theme.radius.card); s.setProperty('--r-btn', theme.radius.btn); s.setProperty('--shadow-card', theme.shadow.card); s.setProperty('--touch', theme.touch);
}

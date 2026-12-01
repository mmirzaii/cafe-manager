// ★ تنها فایل تنظیم ظاهر برنامه: رنگ‌ها، فونت، گردی گوشه‌ها، سایه
export const theme = {
  colors: {
    primary: '#3a2f2a', secondary: '#92987d', accent: '#d9822b',
    bg: '#faf6f1', surface: '#ffffff', ink: '#2b1d14', muted: '#8a7b6e', line: '#eadfd3',
    success: '#2f8f5b', warning: '#d9a21b', error: '#c0392b',
  },
  font: "shabnam, Tahoma, sans-serif",
  fontSize: "16px", // اندازه پایه همه نوشته‌ها؛ بزرگ‌تر = همه چیز بزرگ‌تر
  radius: { card: '18px', btn: '14px' },
  shadow: { card: '0 2px 10px rgba(60,35,15,.08)' },
};
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' ');
export function applyTheme() {
  const s = document.documentElement.style;
  Object.entries(theme.colors).forEach(([k, v]) => s.setProperty(`--c-${k}`, rgb(v)));
  s.setProperty('--font', theme.font); s.fontSize = theme.fontSize; s.setProperty('--r-card', theme.radius.card);
  s.setProperty('--r-btn', theme.radius.btn); s.setProperty('--shadow-card', theme.shadow.card);
}

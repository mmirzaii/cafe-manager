import { createRoot } from 'react-dom/client'; import App from './App'; import './index.css'; import { applyTheme } from './theme/theme';
applyTheme('fa');   // تا بارگذاری تنظیمات، رنگ و فونت پیش‌فرض (همان رفتار نسخه‌های قبل)؛ بعد از آن SettingsProvider زبان ذخیره‌شده را اعمال می‌کند
createRoot(document.getElementById('root')!).render(<App />);

import { createRoot } from 'react-dom/client'; import App from './App'; import './index.css'; import { applyTheme } from './theme/theme';
applyTheme('en');   // تا بارگذاری تنظیمات؛ بعد از آن SettingsProvider زبان ذخیره‌شده‌ی کاربر را اعمال می‌کند
createRoot(document.getElementById('root')!).render(<App />);

import { createRoot } from 'react-dom/client'; import App from './App'; import './index.css'; import { applyTheme } from './theme/theme';
applyTheme();
createRoot(document.getElementById('root')!).render(<App />);

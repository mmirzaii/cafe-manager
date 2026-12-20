import { useEffect, useState } from 'react'; import { Home, BarChart3, ShoppingCart, Settings as Gear, RotateCw } from 'lucide-react';
import { initDb } from './lib/db'; import { Settings as S } from './lib/settings'; import Dashboard from './screens/Dashboard'; import Ingredients from './screens/Ingredients';
import Products from './screens/Products'; import Sales from './screens/Sales'; import Reports from './screens/Reports'; import SettingsScreen from './screens/Settings';
import { CoffeeBean, TakeawayCup } from './icons'; import { initialNav, toggleSettings, selectTab, navTone, navStroke, NavState } from './lib/nav'; import { SettingsProvider, useSettings } from './settings'; import { DialogProvider } from './dialogs'; import { t, errText, TKey } from './i18n';
const TABS = [['home', 'nav.home', Home], ['ing', 'nav.ingredients', CoffeeBean], ['menu', 'nav.menu', TakeawayCup], ['sales', 'nav.sales', ShoppingCart], ['rep', 'nav.reports', BarChart3]] as const;
function Shell() {
  const [nav, setNav] = useState<NavState>(initialNav); const { lang } = useSettings(); const { tab, settingsOpen } = nav;
  const go = (k: string) => setNav(n => selectTab(n, k));
  return (<div className="min-h-screen pb-24 pt-[env(safe-area-inset-top)]">
    <header className="max-w-xl mx-auto px-4 pt-3 flex items-center justify-between"><span className="font-bold text-primary">{t('app.name')}</span>
      <button className={`icon-btn ${navTone(settingsOpen)}`} aria-label={t(settingsOpen ? 'nav.closeSettings' : 'nav.settings')} aria-pressed={settingsOpen} data-testid="settings-toggle" onClick={() => setNav(toggleSettings)}><Gear size={22} strokeWidth={navStroke(settingsOpen)} /></button></header>
    <main className="p-4 max-w-xl mx-auto" data-lang={lang}>
      {/* صفحه‌ی فعلی هنگام باز بودن تنظیمات فقط پنهان می‌شود (نه حذف)، تا با بستن تنظیمات دقیقاً با همان وضعیت برگردد */}
      <div hidden={settingsOpen}>
        {tab === 'home' && <Dashboard go={go} />}{tab === 'ing' && <Ingredients />}{tab === 'menu' && <Products />}
        {tab === 'sales' && <Sales />}{tab === 'rep' && <Reports />}</div>
      {settingsOpen && <SettingsScreen />}
    </main>
    <nav aria-label={t('app.name')} className="fixed bottom-0 inset-x-0 bg-surface border-t border-line flex pb-[env(safe-area-inset-bottom)] z-40">
      {TABS.map(([k, l, I]) => { const active = !settingsOpen && tab === k; return (<button key={k} onClick={() => go(k)} aria-current={active ? 'page' : undefined} className={`flex-1 min-h-[56px] py-2 flex flex-col items-center justify-center text-xs gap-1 ${navTone(active)}`}><I size={22} strokeWidth={navStroke(active)} />{t(l as TKey)}</button>); })}
    </nav></div>);
}
export default function App() {
  const [settings, setSettings] = useState<S | null>(null); const [err, setErr] = useState('');
  useEffect(() => { initDb().then(setSettings).catch(e => setErr(errText(e))); }, []);
  if (err) return <div role="alert" className="p-6 text-error space-y-3"><p>{t('common.dbError', { msg: err })}</p><button className="btn2" onClick={() => location.reload()}><RotateCw size={18} />{t('common.retry')}</button></div>;
  if (!settings) return <div role="status" aria-busy="true" className="p-6 flex justify-center"><span className="h-3 w-3 rounded-full bg-muted animate-pulse" /></div>;   // بدون متن: زبان کاربر هنوز بارگذاری نشده
  return (<SettingsProvider initial={settings}><DialogProvider><Shell /></DialogProvider></SettingsProvider>);
}

import { useEffect, useState } from 'react'; import { Home, BarChart3, ShoppingCart, Settings as Gear, RotateCw } from 'lucide-react';
import { initDb } from './lib/db'; import { Settings as S } from './lib/settings'; import Dashboard from './screens/Dashboard'; import Ingredients from './screens/Ingredients';
import Products from './screens/Products'; import Sales from './screens/Sales'; import Reports from './screens/Reports'; import SettingsScreen from './screens/Settings';
import { CoffeeBean, TakeawayCup } from './icons'; import { SettingsProvider, useSettings } from './settings'; import { DialogProvider } from './dialogs'; import { t, errText, TKey } from './i18n';
const TABS = [['home', 'nav.home', Home], ['ing', 'nav.ingredients', CoffeeBean], ['menu', 'nav.menu', TakeawayCup], ['sales', 'nav.sales', ShoppingCart], ['rep', 'nav.reports', BarChart3]] as const;
function Shell() {
  const [tab, setTab] = useState('home'); const { lang } = useSettings();
  return (<div className="min-h-screen pb-24 pt-[env(safe-area-inset-top)]">
    <header className="max-w-xl mx-auto px-4 pt-3 flex items-center justify-between"><span className="font-bold text-primary">{t('app.name')}</span>
      <button className={`icon-btn ${tab === 'settings' ? 'text-accent' : 'text-muted'}`} aria-label={t('nav.settings')} aria-current={tab === 'settings'} onClick={() => setTab('settings')}><Gear size={22} /></button></header>
    <main className="p-4 max-w-xl mx-auto" data-lang={lang}>
      {tab === 'home' && <Dashboard go={setTab} />}{tab === 'ing' && <Ingredients />}{tab === 'menu' && <Products />}
      {tab === 'sales' && <Sales />}{tab === 'rep' && <Reports />}{tab === 'settings' && <SettingsScreen />}
    </main>
    <nav aria-label={t('app.name')} className="fixed bottom-0 inset-x-0 bg-surface border-t border-line flex pb-[env(safe-area-inset-bottom)] z-40">
      {TABS.map(([k, l, I]) => (<button key={k} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined} className={`flex-1 min-h-[56px] py-2 flex flex-col items-center justify-center text-xs gap-1 ${tab === k ? 'text-primary font-bold' : 'text-muted'}`}><I size={22} strokeWidth={tab === k ? 2.4 : 2} />{t(l as TKey)}</button>))}
    </nav></div>);
}
export default function App() {
  const [settings, setSettings] = useState<S | null>(null); const [err, setErr] = useState('');
  useEffect(() => { initDb().then(setSettings).catch(e => setErr(errText(e))); }, []);
  if (err) return <div role="alert" className="p-6 text-error space-y-3"><p>{t('common.dbError', { msg: err })}</p><button className="btn2" onClick={() => location.reload()}><RotateCw size={18} />{t('common.retry')}</button></div>;
  if (!settings) return <div className="p-6 text-muted">{t('common.loading')}</div>;
  return (<SettingsProvider initial={settings}><DialogProvider><Shell /></DialogProvider></SettingsProvider>);
}

import { useEffect, useState } from 'react'; import { Home, Carrot, UtensilsCrossed, BarChart3, ShoppingCart } from 'lucide-react';
import { initDb } from './lib/db'; import Dashboard from './screens/Dashboard'; import Ingredients from './screens/Ingredients';
import Products from './screens/Products'; import Sales from './screens/Sales'; import Reports from './screens/Reports';
const TABS = [['home', 'داشبورد', Home], ['ing', 'مواد اولیه', Carrot], ['menu', 'منو', UtensilsCrossed], ['sales', 'فروش', ShoppingCart], ['rep', 'گزارش‌ها', BarChart3]] as const;
export default function App() {
  const [ready, setReady] = useState(false); const [err, setErr] = useState(''); const [tab, setTab] = useState('home');
  useEffect(() => { initDb().then(() => setReady(true)).catch(e => setErr(String(e?.message ?? e))); }, []);
  if (err) return <div className="p-6 text-error">خطا در پایگاه داده: {err}</div>;
  if (!ready) return <div className="p-6 text-muted">در حال بارگذاری…</div>;
  return (<div className="min-h-screen pb-24 pt-[env(safe-area-inset-top)]">
    <div className="p-4 max-w-xl mx-auto">
      {tab === 'home' && <Dashboard go={setTab} />}{tab === 'ing' && <Ingredients />}{tab === 'menu' && <Products />}
      {tab === 'sales' && <Sales />}{tab === 'rep' && <Reports />}
    </div>
    <nav className="fixed bottom-0 inset-x-0 bg-surface border-t border-line flex pb-[env(safe-area-inset-bottom)]">
      {TABS.map(([k, l, I]) => (<button key={k} onClick={() => setTab(k)} className={`flex-1 py-3 flex flex-col items-center text-xs gap-1 ${tab === k ? 'text-primary font-bold' : 'text-muted'}`}><I size={22} />{l}</button>))}
    </nav></div>);
}

import { useEffect, useState } from 'react'; import { q } from '../lib/db'; import { jStr, monthRange, toJalali, faDate } from '../lib/jalali'; import { fa } from '../lib/fmt'; import { Stat } from '../ui';
import { TrendChart } from '../charts';
export const agg = (a: string, b: string) => q('SELECT s.date, SUM(i.qty) n, SUM(i.qty*i.sell_price) rev, SUM(i.qty*i.unit_cost) cost FROM sales s JOIN sale_items i ON i.sale_id=s.id WHERE s.date BETWEEN ? AND ? GROUP BY s.date ORDER BY s.date', [a, b]);
const sum = (r: any[]) => r.reduce((s, x) => ({ n: s.n + x.n, rev: s.rev + x.rev, cost: s.cost + x.cost }), { n: 0, rev: 0, cost: 0 });
export default function Dashboard({ go }: { go: (t: string) => void }) {
  const [today, setToday] = useState<any>(sum([])); const [month, setMonth] = useState<any>(sum([])); const [trend, setTrend] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const n = new Date(), t = jStr(n); const [y, m] = toJalali(n.getFullYear(), n.getMonth() + 1, n.getDate()); const [a, b] = monthRange(y, m);
    const rows = await agg(a, b); setToday(sum(rows.filter(r => r.date === t))); setMonth(sum(rows)); setTrend(rows.slice(-14).map(r => ({ d: faDate(r.date.slice(8)), rev: r.rev })));
  })(); }, []);
  return (<div className="space-y-3"><h1 className="text-xl font-bold">امروز · {faDate(jStr(new Date()))}</h1>
    <div className="grid grid-cols-2 gap-3"><Stat label="فروش امروز (تومان)" value={fa(today.rev)} /><Stat label="هزینه تولید امروز" value={fa(today.cost)} />
      <Stat label="سود ناخالص امروز" value={fa(today.rev - today.cost)} tone="text-success" /><Stat label="تعداد فروخته‌شده" value={fa(today.n)} />
      <Stat label="فروش این ماه" value={fa(month.rev)} /><Stat label="سود ناخالص این ماه" value={fa(month.rev - month.cost)} tone="text-success" /></div>
    <div className="card"><div className="text-sm text-muted mb-1">روند فروش ۱۴ روز اخیر</div><TrendChart data={trend} /></div>
    <button className="btn w-full" onClick={() => go('sales')}>ثبت فروش امروز</button></div>);
}

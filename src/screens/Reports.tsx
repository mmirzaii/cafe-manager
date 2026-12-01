import { useEffect, useRef, useState } from 'react'; import { q, exportBackup, importBackup } from '../lib/db'; import { toJalali, MONTHS, monthRange, faDate } from '../lib/jalali';
import { fa, faDec, num } from '../lib/fmt'; import { Stat } from '../ui'; import { agg } from './Dashboard'; import { CompareChart } from '../charts';
const en = (s: string) => s.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
export default function Reports() {
  const n = new Date(), [cy, cm] = toJalali(n.getFullYear(), n.getMonth() + 1, n.getDate()); const [y, setY] = useState(cy), [m, setM] = useState(cm);
  const [from, setFrom] = useState(''), [to, setTo] = useState(''); const [days, setDays] = useState<any[]>([]); const [prods, setProds] = useState<any[]>([]); const f = useRef<HTMLInputElement>(null);
  const [a, b] = from && to ? [en(from), en(to)] : monthRange(y, m);
  useEffect(() => { (async () => { setDays(await agg(a, b));
    setProds(await q('SELECT product_name name, SUM(qty) n, SUM(qty*sell_price) rev, SUM(qty*(sell_price-unit_cost)) profit FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.date BETWEEN ? AND ? GROUP BY product_name', [a, b])); })(); }, [a, b]);
  const t = days.reduce((s, x) => ({ n: s.n + x.n, rev: s.rev + x.rev, cost: s.cost + x.cost }), { n: 0, rev: 0, cost: 0 }), gp = t.rev - t.cost;
  const restore = async (e: any) => { const file = e.target.files?.[0]; if (!file) return; if (!confirm('همه اطلاعات فعلی با پشتیبان جایگزین می‌شود. ادامه می‌دهید؟')) return;
    try { await importBackup(await file.text()); alert('بازیابی انجام شد'); location.reload(); } catch (er: any) { alert('خطا: ' + er.message); } };
  return (<div className="space-y-3">
    <div className="flex gap-2"><select className="inp" value={m} onChange={e => { setM(+e.target.value); setFrom(''); }}>{MONTHS.map((x, i) => <option key={i} value={i + 1}>{x}</option>)}</select>
      <input className="inp !w-28" inputMode="numeric" value={y.toLocaleString('fa-IR', { useGrouping: false })} onChange={e => { const v = num(e.target.value); if (v > 1300 && v < 1600) setY(v); setFrom(''); }} /></div>
    <div className="flex gap-2"><input className="inp" placeholder="از ۱۴۰۵/۰۱/۰۱" value={from} onChange={e => setFrom(e.target.value)} /><input className="inp" placeholder="تا ۱۴۰۵/۰۱/۳۱" value={to} onChange={e => setTo(e.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><Stat label="فروش کل" value={fa(t.rev)} /><Stat label="هزینه تولید" value={fa(t.cost)} /><Stat label="سود ناخالص (نه سود خالص)" value={fa(gp)} tone="text-success" />
      <Stat label="حاشیه سود ناخالص" value={(t.rev ? faDec((gp / t.rev) * 100) : '۰') + '٪'} /><Stat label="تعداد فروخته‌شده" value={fa(t.n)} /></div>
    <div className="card"><div className="text-sm text-muted mb-1">فروش و هزینه تولید به تفکیک روز</div><CompareChart data={days.map(d => ({ d: faDate(d.date.slice(8)), rev: d.rev, cost: d.cost }))} /></div>
    <div className="card"><b>پرفروش‌ترین‌ها</b>{[...prods].sort((x, y) => y.n - x.n).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1"><span>{p.name}</span><span>{fa(p.n)} عدد</span></div>)}</div>
    <div className="card"><b>پرسودترین‌ها (ناخالص)</b>{[...prods].sort((x, y) => y.profit - x.profit).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1"><span>{p.name}</span><span>{fa(p.profit)}</span></div>)}</div>
    <div className="card space-y-2"><b>پشتیبان‌گیری</b><button className="btn w-full" onClick={() => exportBackup().catch(e => alert(e.message))}>خروجی پشتیبان</button>
      <button className="btn2 w-full" onClick={() => f.current?.click()}>بازیابی از فایل</button><input ref={f} type="file" accept=".json" hidden onChange={restore} /></div></div>);
}

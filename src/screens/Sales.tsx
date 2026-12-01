import { useEffect, useState } from 'react'; import { Minus, Plus, Search, ChevronRight, ChevronLeft, Trash2 } from 'lucide-react';
import { q, run, tx } from '../lib/db'; import { loadProducts } from '../lib/data'; import { jStr, faDate } from '../lib/jalali'; import { fa } from '../lib/fmt';
interface Row { product_id: number; name: string; price: number; cost: number; qty: number; }
const en = (v: string) => parseInt(v.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))));
export default function Sales() {
  const [d, setD] = useState(new Date()); const [rows, setRows] = useState<Row[]>([]); const [s, setS] = useState(''); const [msg, setMsg] = useState(''); const [exists, setExists] = useState(false);
  const date = jStr(d);
  useEffect(() => { (async () => {
    const ps = await loadProducts(); const old = await q('SELECT i.* FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.date=?', [date]); setExists(old.length > 0);
    // برای محصولی که قبلاً در همین روز ثبت شده، snapshot قبلی حفظ می‌شود
    const list: Row[] = ps.map(p => { const o = old.find(x => x.product_id === p.id); return o ? { product_id: p.id, name: o.product_name, price: o.sell_price, cost: o.unit_cost, qty: o.qty } : { product_id: p.id, name: p.name, price: p.sell_price, cost: p.final, qty: 0 }; });
    old.filter(o => !ps.some(p => p.id === o.product_id)).forEach(o => list.push({ product_id: o.product_id, name: o.product_name, price: o.sell_price, cost: o.unit_cost, qty: o.qty }));
    setRows(list); })(); }, [date]);
  const set = (id: number, v: number) => setRows(r => r.map(x => x.product_id === id ? { ...x, qty: Math.max(0, Math.min(9999, v || 0)) } : x));
  const sold = rows.filter(r => r.qty > 0), items = sold.reduce((t, r) => t + r.qty, 0), rev = sold.reduce((t, r) => t + r.qty * r.price, 0), cost = sold.reduce((t, r) => t + r.qty * r.cost, 0);
  const save = async () => {
    if (!sold.length) return alert('هیچ فروشی وارد نشده است');
    await run('INSERT OR IGNORE INTO sales(date) VALUES(?)', [date]); const [sl] = await q('SELECT id FROM sales WHERE date=?', [date]);
    await tx([{ statement: 'DELETE FROM sale_items WHERE sale_id=?', values: [sl.id] }, ...sold.map(r => ({ statement: 'INSERT INTO sale_items(sale_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(?,?,?,?,?,?)', values: [sl.id, r.product_id, r.name, r.price, r.cost, r.qty] }))]);
    setExists(true); setMsg('✓ ذخیره شد'); setTimeout(() => setMsg(''), 2000);
  };
  const del = async () => { if (!confirm('فروش این روز کاملاً حذف شود؟')) return; const [sl] = await q('SELECT id FROM sales WHERE date=?', [date]);
    if (sl) await tx([{ statement: 'DELETE FROM sale_items WHERE sale_id=?', values: [sl.id] }, { statement: 'DELETE FROM sales WHERE id=?', values: [sl.id] }]); setRows(r => r.map(x => ({ ...x, qty: 0 }))); setExists(false); };
  const shift = (n: number) => setD(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12));
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return (<div className="space-y-3 pb-32">
    <div className="card flex items-center justify-between"><button onClick={() => shift(-1)}><ChevronRight /></button>
      <label className="font-bold relative">{faDate(date)}<input type="date" className="absolute inset-0 opacity-0" value={iso} onChange={e => e.target.value && setD(new Date(e.target.value + 'T12:00:00'))} /></label>
      <button onClick={() => shift(1)}><ChevronLeft /></button></div>
    <div className="relative"><Search className="absolute right-3 top-3.5 text-muted" size={18} /><input className="inp pr-10" placeholder="جستجوی محصول…" value={s} onChange={e => setS(e.target.value)} /></div>
    {rows.filter(r => r.name.includes(s.trim())).map(r => (<div key={r.product_id} className="card flex items-center gap-2">
      <div className="flex-1"><div className="font-bold">{r.name}</div><div className="text-xs text-muted">{fa(r.price)} تومان</div></div>
      <button className="btn2 !p-2" onClick={() => set(r.product_id, r.qty - 1)}><Minus size={18} /></button>
      <input className="w-12 text-center bg-transparent font-bold" inputMode="numeric" value={r.qty.toLocaleString('fa-IR')} onChange={e => set(r.product_id, en(e.target.value))} />
      <button className="btn !p-2" onClick={() => set(r.product_id, r.qty + 1)}><Plus size={18} /></button></div>))}
    {!rows.length && <p className="text-center text-muted py-10">ابتدا محصولی در منو ثبت کنید</p>}
    <div className="fixed bottom-16 inset-x-0 px-4 pb-2"><div className="card max-w-xl mx-auto space-y-2">
      <div className="grid grid-cols-4 gap-1 text-center text-xs"><div>تعداد<br /><b>{fa(items)}</b></div><div>فروش<br /><b>{fa(rev)}</b></div><div>هزینه<br /><b>{fa(cost)}</b></div><div>سود ناخالص<br /><b className="text-success">{fa(rev - cost)}</b></div></div>
      <div className="flex gap-2"><button className="btn flex-1" onClick={save}>{msg || 'ذخیره فروش'}</button>{exists && <button className="btn2" onClick={del}><Trash2 className="text-error" /></button>}</div></div></div>
  </div>);
}

import { useEffect, useState } from 'react'; import { Plus, Search } from 'lucide-react';
import { q, run } from '../lib/db'; import { UNITS, U, compatible, costPerBase } from '../lib/units'; import { fa, faDec, num } from '../lib/fmt'; import { Modal, Field } from '../ui';
const base = (u: U) => UNITS[u].g === 'm' ? 'گرم' : UNITS[u].g === 'v' ? 'میلی‌لیتر' : UNITS[u].l;
export default function Ingredients() {
  const [rows, setRows] = useState<any[]>([]); const [s, setS] = useState(''); const [ed, setEd] = useState<any>(null);
  const load = async () => setRows(await q('SELECT * FROM ingredients WHERE active=1 ORDER BY name')); useEffect(() => { load(); }, []);
  const save = async () => {
    const name = ed.name.trim(), price = Math.round(num(ed.price)), qty = num(ed.qty);
    if (!name || !(price >= 0) || !(qty > 0)) return alert('نام، قیمت و مقدار معتبر وارد کنید');
    if (ed.id) {
      const used = await q('SELECT DISTINCT unit FROM recipe_items WHERE ingredient_id=?', [ed.id]);
      if (used.some(r => !compatible(ed.unit, r.unit))) return alert('این ماده در دستور پخت‌ها با واحد ناسازگار استفاده شده است');
      await run('UPDATE ingredients SET name=?,price=?,qty=?,unit=? WHERE id=?', [name, price, qty, ed.unit, ed.id]);
    } else await run('INSERT INTO ingredients(name,price,qty,unit) VALUES(?,?,?,?)', [name, price, qty, ed.unit]);
    setEd(null); load();
  };
  const del = async () => {
    if (!confirm('حذف شود؟')) return;
    const [u] = await q('SELECT COUNT(*) c FROM recipe_items WHERE ingredient_id=?', [ed.id]);
    await run(u.c > 0 ? 'UPDATE ingredients SET active=0 WHERE id=?' : 'DELETE FROM ingredients WHERE id=?', [ed.id]); setEd(null); load();
  };
  return (<div className="space-y-3">
    <div className="flex gap-2"><div className="relative flex-1"><Search className="absolute right-3 top-3.5 text-muted" size={18} />
      <input className="inp pr-10" placeholder="جستجو…" value={s} onChange={e => setS(e.target.value)} /></div>
      <button className="btn" onClick={() => setEd({ name: '', price: '', qty: '', unit: 'g' })}><Plus /></button></div>
    {rows.filter(r => r.name.includes(s.trim())).map(r => (<button key={r.id} className="card w-full text-right" onClick={() => setEd({ ...r })}>
      <div className="font-bold">{r.name}</div>
      <div className="text-sm text-muted">{fa(r.price)} تومان برای {faDec(r.qty)} {UNITS[r.unit as U].l}</div>
      <div className="text-xs text-accent">{faDec(costPerBase(r.price, r.qty, r.unit))} تومان به ازای هر {base(r.unit)}</div></button>))}
    {!rows.length && <p className="text-center text-muted py-10">ماده‌ای ثبت نشده است</p>}
    {ed && <Modal title={ed.id ? 'ویرایش ماده' : 'ماده جدید'} onClose={() => setEd(null)}>
      <Field label="نام"><input className="inp" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} /></Field>
      <Field label="قیمت خرید (تومان)"><input className="inp" inputMode="decimal" value={ed.price} onChange={e => setEd({ ...ed, price: e.target.value })} /></Field>
      <div className="flex gap-2"><div className="flex-1"><Field label="مقدار خرید"><input className="inp" inputMode="decimal" value={ed.qty} onChange={e => setEd({ ...ed, qty: e.target.value })} /></Field></div>
        <div className="flex-1"><Field label="واحد"><select className="inp" value={ed.unit} onChange={e => setEd({ ...ed, unit: e.target.value })}>
          {Object.entries(UNITS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select></Field></div></div>
      <button className="btn w-full" onClick={save}>ذخیره</button>
      {ed.id && <button className="btn2 w-full text-error" onClick={del}>حذف</button>}</Modal>}
  </div>);
}

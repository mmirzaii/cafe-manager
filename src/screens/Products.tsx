import { useEffect, useState } from 'react'; import { Plus, Search, RotateCcw, Trash2 } from 'lucide-react';
import { q, run, tx } from '../lib/db'; import { loadProducts, Product } from '../lib/data'; import { UNITS, U, Spec, compatibleUnits, lineCost, validPackSize } from '../lib/units';
import { fa, faDec, num } from '../lib/fmt'; import { Modal, Field, NumericInput } from '../ui';
export default function Products() {
  const [ps, setPs] = useState<Product[]>([]); const [ings, setIngs] = useState<any[]>([]); const [s, setS] = useState(''); const [ed, setEd] = useState<any>(null); const [pick, setPick] = useState(false); const [ps2, setPs2] = useState('');
  const load = async () => { setPs(await loadProducts()); setIngs(await q('SELECT * FROM ingredients WHERE active=1 ORDER BY name')); }; useEffect(() => { load(); }, []);
  const lc = (it: any) => { const i = ings.find(x => x.id === it.ingredient_id); return i && num(it.qty) > 0 ? lineCost(i as Spec, num(it.qty), it.unit) : 0; };   // null = قابل محاسبه نیست (مثلاً تعداد داخل بسته ثبت نشده)
  const calc = (items: any[]) => items.reduce((t, it) => t + (lc(it) ?? 0), 0);
  const open = (p?: Product) => setEd(p ? { id: p.id, name: p.name, price: String(p.sell_price), override: p.cost_override == null ? '' : String(p.cost_override), items: p.items.map(i => ({ ingredient_id: i.ingredient_id, qty: String(i.qty), unit: i.unit })) } : { name: '', price: '', override: '', items: [] });
  const save = async () => {
    const price = Math.round(num(ed.price)); if (!ed.name.trim() || !(price >= 0)) return alert('نام و قیمت فروش معتبر وارد کنید');
    if (ed.items.some((i: any) => !(num(i.qty) > 0))) return alert('مقدار همه مواد باید بیشتر از صفر باشد');
    if (ed.override === '' && ed.items.some((i: any) => lc(i) == null)) return alert('هزینه‌ی بعضی مواد قابل محاسبه نیست؛ ابتدا تعداد داخل بسته‌ی آن مواد را کامل کنید (یا هزینه را دستی وارد کنید)');
    const ov = ed.override === '' ? null : Math.round(num(ed.override)); let id = ed.id;
    if (id) await run('UPDATE products SET name=?,sell_price=?,cost_override=? WHERE id=?', [ed.name.trim(), price, ov, id]);
    else id = await run('INSERT INTO products(name,sell_price,cost_override) VALUES(?,?,?)', [ed.name.trim(), price, ov]);
    await tx([{ statement: 'DELETE FROM recipe_items WHERE product_id=?', values: [id] }, ...ed.items.map((i: any) => ({ statement: 'INSERT INTO recipe_items(product_id,ingredient_id,qty,unit) VALUES(?,?,?,?)', values: [id, i.ingredient_id, num(i.qty), i.unit] }))]);
    setEd(null); load();
  };
  const del = async () => { if (!confirm('محصول حذف شود؟ (فروش‌های قبلی حفظ می‌شود)')) return;
    const [u] = await q('SELECT COUNT(*) c FROM order_items WHERE product_id=?', [ed.id]);
    if (u.c > 0) await run('UPDATE products SET active=0 WHERE id=?', [ed.id]); else { await run('DELETE FROM recipe_items WHERE product_id=?', [ed.id]); await run('DELETE FROM products WHERE id=?', [ed.id]); } setEd(null); load(); };
  const c = ed ? calc(ed.items) : 0, fin = ed ? (ed.override === '' ? c : Math.round(num(ed.override)) || 0) : 0, sp = ed ? Math.round(num(ed.price)) || 0 : 0, profit = sp - fin;
  const upd = (k: number, patch: any) => { const a = [...ed.items]; a[k] = { ...a[k], ...patch }; setEd({ ...ed, items: a }); };
  return (<div className="space-y-3">
    <div className="flex gap-2"><div className="relative flex-1"><Search className="absolute right-3 top-3.5 text-muted" size={18} /><input className="inp pr-10" placeholder="جستجوی محصول…" value={s} onChange={e => setS(e.target.value)} /></div>
      <button className="btn" onClick={() => open()}><Plus /></button></div>
    {ps.filter(p => p.name.includes(s.trim())).map(p => (<button key={p.id} className="card w-full text-right" onClick={() => open(p)}>
      <div className="font-bold">{p.name}</div><div className="text-sm text-muted">فروش {fa(p.sell_price)} · هزینه {fa(p.final)} · سود {fa(p.sell_price - p.final)}</div></button>))}
    {!ps.length && <p className="text-center text-muted py-10">محصولی ثبت نشده است</p>}
    {ed && <Modal title={ed.id ? 'ویرایش محصول' : 'محصول جدید'} onClose={() => setEd(null)}>
      <Field label="نام محصول"><input className="inp" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} /></Field>
      <Field label="قیمت فروش (تومان)"><NumericInput value={ed.price} onChange={v => setEd({ ...ed, price: v })} /></Field>
      <div className="font-bold">دستور پخت</div>
      {ed.items.map((it: any, k: number) => { const i = ings.find(x => x.id === it.ingredient_id); return (<div key={k} className="flex gap-2 items-center">
        <span className="flex-1 text-sm">{i?.name ?? '—'}</span>
        <NumericInput decimal className="inp !w-20" value={it.qty} onChange={v => upd(k, { qty: v })} />
        <select className="inp !w-24" value={it.unit} onChange={e => upd(k, { unit: e.target.value })}>{(i ? compatibleUnits(i.unit as U).filter(u => u !== 'piece' || i.unit !== 'pack' || validPackSize(i.pack_size)) : []).map(u => <option key={u} value={u}>{UNITS[u].l}</option>)}</select>
        <button onClick={() => setEd({ ...ed, items: ed.items.filter((_: any, j: number) => j !== k) })}><Trash2 size={18} className="text-error" /></button></div>); })}
      <button className="btn2 w-full" onClick={() => setPick(true)}>+ افزودن ماده</button>
      <div className="card space-y-2 text-sm">{ed.items.some((it: any) => lc(it) == null) && <div className="text-xs text-error">هزینه‌ی بعضی مواد قابل محاسبه نیست (تعداد داخل بسته‌ی آن ماده ثبت نشده). آن مواد را در بخش «مواد اولیه» کامل کنید.</div>}<div className="flex justify-between"><span>هزینه محاسبه‌شده</span><b>{fa(c)}</b></div>
        <div className="flex items-center gap-2"><span className="flex-1">هزینه نهایی</span><NumericInput className="inp !w-32" placeholder={fa(c)} value={ed.override} onChange={v => setEd({ ...ed, override: v })} />
          <button title="بازنشانی" onClick={() => setEd({ ...ed, override: '' })}><RotateCcw size={18} /></button></div>
        <div className="text-xs text-muted">{ed.override === '' ? 'هزینه نهایی خودکار از مواد محاسبه می‌شود' : 'هزینه دستی است و با تغییر قیمت مواد عوض نمی‌شود'}</div>
        <div className="flex justify-between"><span>سود هر عدد</span><b className={profit < 0 ? 'text-error' : 'text-success'}>{fa(profit)}</b></div>
        <div className="flex justify-between"><span>حاشیه سود</span><b>{sp ? faDec((profit / sp) * 100) : '۰'}٪</b></div></div>
      <button className="btn w-full" onClick={save}>ذخیره</button>{ed.id && <button className="btn2 w-full text-error" onClick={del}>حذف محصول</button>}</Modal>}
    {pick && <Modal title="انتخاب ماده" onClose={() => setPick(false)}><input className="inp" placeholder="جستجو…" value={ps2} onChange={e => setPs2(e.target.value)} />
      {ings.filter(i => i.name.includes(ps2.trim())).map(i => (<button key={i.id} className="card w-full text-right" onClick={() => { setEd({ ...ed, items: [...ed.items, { ingredient_id: i.id, qty: '', unit: i.unit === 'pack' && validPackSize(i.pack_size) ? 'piece' : i.unit }] }); setPick(false); setPs2(''); }}>{i.name}</button>))}</Modal>}
  </div>);
}

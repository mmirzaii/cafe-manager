import { useEffect, useState } from 'react'; import { Plus, Search, AlertTriangle } from 'lucide-react';
import { q, tx } from '../lib/db'; import { UNITS, U, Spec, compatible, costPerBase, unitRate, baseLabel, validPackSize, specComplete } from '../lib/units';
import { fa, faDec, num } from '../lib/fmt'; import { Modal, Field, NumericInput, Seg } from '../ui'; import { sameSpec, nextEffectiveAt } from '../lib/pricing';
import { jStr, faDate, hhmm } from '../lib/jalali'; import { buildItemSaveStmts } from '../lib/orders';
type Kind = 'ingredient' | 'extra';
const TABLE: Record<Kind, string> = { ingredient: 'ingredients', extra: 'extras' };
const WORDS: Record<Kind, { s: string; none: string }> = { ingredient: { s: 'ماده', none: 'ماده‌ای ثبت نشده است' }, extra: { s: 'مورد جانبی', none: 'مورد جانبی ثبت نشده است (مثل لیوان، نی، درب)' } };
const when = (ts: number) => `${faDate(jStr(new Date(ts)))} ${faDate(hhmm(ts))}`;
const specOf = (e: any): Spec => ({ price: Math.round(num(e.price)), qty: num(e.qty), unit: e.unit as U, pack_size: e.unit === 'pack' ? (e.pack === '' ? null : num(e.pack)) : null });

/** مواد اولیه و موارد جانبی با یک فرم یکسان. هر تغییر قیمت/مقدار/واحد/تعداد داخل بسته در «تاریخچه قیمت» با زمان شروع اعتبار ثبت می‌شود. */
export default function Ingredients() {
  const [kind, setKind] = useState<Kind>('ingredient'); const T = TABLE[kind], W = WORDS[kind];
  const [rows, setRows] = useState<any[]>([]); const [s, setS] = useState(''); const [ed, setEd] = useState<any>(null); const [hist, setHist] = useState<any[]>([]);
  const load = async () => setRows(await q(`SELECT * FROM ${T} WHERE active=1 ORDER BY name`)); useEffect(() => { load(); setS(''); }, [kind]);
  const open = async (r?: any) => {
    setEd(r ? { id: r.id, name: r.name, price: String(r.price), qty: String(r.qty), unit: r.unit, pack: r.pack_size == null ? '' : String(r.pack_size) } : { name: '', price: '', qty: '', unit: kind === 'extra' ? 'pack' : 'g', pack: '' });
    setHist(r ? await q('SELECT * FROM price_history WHERE item_type=? AND item_id=? ORDER BY effective_at DESC,id DESC', [kind, r.id]) : []);
  };
  const sp = ed ? specOf(ed) : null;
  const save = async () => {
    const name = ed.name.trim(), spec = specOf(ed);
    if (!name || !(spec.price >= 0) || !(spec.qty > 0)) return alert('نام، قیمت و مقدار معتبر وارد کنید');
    if (ed.unit === 'pack' && !validPackSize(spec.pack_size)) return alert('تعداد داخل هر بسته باید یک عدد صحیح بزرگ‌تر از صفر باشد');
    const now = Date.now();
    if (ed.id) {
      if (kind === 'ingredient') {
        const used = await q('SELECT DISTINCT unit FROM recipe_items WHERE ingredient_id=?', [ed.id]);
        if (used.some(r => !compatible(ed.unit, r.unit))) return alert('این ماده در دستور پخت‌ها با واحد ناسازگار استفاده شده است');
      } else {
        const used = await q('SELECT DISTINCT unit FROM order_extras WHERE extra_id=?', [ed.id]);   // سفارش‌های قبلی snapshot دارند؛ فقط هشدار سازگاری برای ویرایش آنها
        if (used.some(r => !compatible(ed.unit, r.unit))) return alert('این مورد در سفارش‌های قبلی با واحد ناسازگار استفاده شده است');
      }
      const h = await q('SELECT effective_at FROM price_history WHERE item_type=? AND item_id=?', [kind, ed.id]);
      const [old] = await q(`SELECT * FROM ${T} WHERE id=?`, [ed.id]);
      await tx(buildItemSaveStmts(kind, T, { id: ed.id, name, spec }, old, h, now));
    } else await tx(buildItemSaveStmts(kind, T, { id: null, name, spec }, null, [], now));
    setEd(null); load();
  };
  const del = async () => {
    if (!confirm('حذف شود؟')) return;
    const [u] = await q(kind === 'ingredient' ? 'SELECT COUNT(*) c FROM recipe_items WHERE ingredient_id=?' : 'SELECT COUNT(*) c FROM order_extras WHERE extra_id=?', [ed.id]);
    await tx(u.c > 0 ? [{ statement: `UPDATE ${T} SET active=0 WHERE id=?`, values: [ed.id] }]
      : [{ statement: `DELETE FROM ${T} WHERE id=?`, values: [ed.id] }, { statement: 'DELETE FROM price_history WHERE item_type=? AND item_id=?', values: [kind, ed.id] }]);
    setEd(null); load();
  };
  const sub = (r: any) => { const c = costPerBase(r as Spec); return r.unit === 'pack' && !validPackSize(r.pack_size) ? null : c; };
  return (<div className="space-y-3">
    <Seg value={kind} onChange={v => setKind(v as Kind)} items={[['ingredient', 'مواد اولیه'], ['extra', 'موارد جانبی']]} />
    <div className="flex gap-2"><div className="relative flex-1"><Search className="absolute right-3 top-3.5 text-muted" size={18} />
      <input className="inp pr-10" placeholder="جستجو…" value={s} onChange={e => setS(e.target.value)} /></div>
      <button className="btn" onClick={() => open()}><Plus /></button></div>
    {rows.filter(r => r.name.includes(s.trim())).map(r => (<button key={r.id} className="card w-full text-right" onClick={() => open(r)}>
      <div className="font-bold">{r.name}</div>
      <div className="text-sm text-muted">{fa(r.price)} تومان برای {faDec(r.qty)} {UNITS[r.unit as U].l}{r.unit === 'pack' && r.pack_size ? ` (هر بسته ${fa(r.pack_size)} عدد)` : ''}</div>
      {sub(r) != null ? <div className="text-xs text-accent">{fa(sub(r)!)} تومان به ازای هر {baseLabel(r.unit)}</div>
        : <div className="text-xs text-error flex items-center gap-1"><AlertTriangle size={14} />تعداد داخل بسته ثبت نشده؛ برای محاسبه‌ی قیمت هر عدد، ویرایش کنید</div>}</button>))}
    {!rows.length && <p className="text-center text-muted py-10">{W.none}</p>}
    {ed && sp && <Modal title={ed.id ? `ویرایش ${W.s}` : `${W.s} جدید`} onClose={() => setEd(null)}>
      <Field label="نام"><input className="inp" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} /></Field>
      <Field label="قیمت خرید (تومان)"><NumericInput value={ed.price} onChange={v => setEd({ ...ed, price: v })} /></Field>
      <div className="flex gap-2"><div className="flex-1"><Field label="مقدار خرید"><NumericInput decimal value={ed.qty} onChange={v => setEd({ ...ed, qty: v })} /></Field></div>
        <div className="flex-1"><Field label="واحد"><select className="inp" value={ed.unit} onChange={e => setEd({ ...ed, unit: e.target.value })}>
          {Object.entries(UNITS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select></Field></div></div>
      {ed.unit === 'pack' && <Field label="تعداد عدد داخل هر بسته" hint="مثلاً اگر هر بسته ۱۰۰ لیوان دارد، ۱۰۰ را وارد کنید"><NumericInput value={ed.pack} onChange={v => setEd({ ...ed, pack: v })} placeholder="مثلاً ۱۰۰" /></Field>}
      <div className="card text-sm space-y-1">
        {sp.unit === 'pack' && (specComplete(sp) && sp.price >= 0
          ? <><div className="flex justify-between"><span>قیمت هر بسته</span><b>{fa(unitRate(sp, 'pack') ?? 0)} تومان</b></div>
            <div className="flex justify-between"><span>قیمت هر عدد</span><b className="text-accent">{fa(unitRate(sp, 'piece') ?? 0)} تومان</b></div></>
          : <div className="text-muted">با وارد کردن قیمت، مقدار و تعداد داخل بسته، قیمت هر عدد اینجا نمایش داده می‌شود</div>)}
        {sp.unit !== 'pack' && (specComplete(sp) && sp.price >= 0
          ? <div className="flex justify-between"><span>قیمت هر {baseLabel(sp.unit)}</span><b className="text-accent">{fa(costPerBase(sp) ?? 0)} تومان</b></div>
          : <div className="text-muted">با وارد کردن قیمت و مقدار، قیمت هر {baseLabel(sp.unit)} اینجا نمایش داده می‌شود</div>)}
      </div>
      <button className="btn w-full" onClick={save}>ذخیره</button>
      {ed.id && <button className="btn2 w-full text-error" onClick={del}>حذف</button>}
      {hist.length > 0 && <details className="card text-sm"><summary className="font-bold cursor-pointer">تاریخچه قیمت ({fa(hist.length)})</summary>
        <div className="space-y-1 mt-2">{hist.map(h => <div key={h.id} className="flex justify-between"><span className="text-muted">{when(h.effective_at)}</span>
          <span>{fa(h.price)} برای {faDec(h.qty)} {UNITS[h.unit as U].l}{h.pack_size ? ` (${fa(h.pack_size)} عددی)` : ''}</span></div>)}</div></details>}
    </Modal>}
  </div>);
}

import { useEffect, useMemo, useState } from 'react'; import { Minus, Plus, Search, ChevronRight, ChevronLeft, Trash2, X } from 'lucide-react';
import { q, tx } from '../lib/db'; import { loadCtx, CostCtx } from '../lib/data'; import { productCostFor } from '../lib/ctx'; import { buildOrderStmts, extraCost } from '../lib/orders'; import { jStr, faDate, hhmm } from '../lib/jalali'; import { fa, num } from '../lib/fmt';
import { Modal, NumericInput } from '../ui'; import { U, UNITS, compatibleUnits, baseUnit, validPackSize } from '../lib/units';
import { extraRateAt, orderTotals, validPct } from '../lib/pricing';

interface Row { product_id: number; name: string; price: number; cost: number; qty: number; snap: boolean; }
interface XRow { extra_id: number | null; name: string; qty: string; unit: U; rate: number | null; }
const PCTS = [0, 10, 20, 50, 100];
const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const tsOf = (day: Date, hm: string) => { const [h, m] = (hm || '12:00').split(':').map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h || 0, m || 0, 0, 0).getTime(); };

export default function Sales() {
  const [d, setD] = useState(new Date()); const date = jStr(d);
  const [orders, setOrders] = useState<any[]>([]); const [ctx, setCtx] = useState<CostCtx | null>(null); const [ed, setEd] = useState<any>(null); const [s, setS] = useState('');
  const load = async () => {
    const os = await q('SELECT * FROM orders WHERE date=? ORDER BY ts,id', [date]);
    const items = await q('SELECT i.* FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.date=?', [date]);
    const ex = await q('SELECT e.* FROM order_extras e JOIN orders o ON o.id=e.order_id WHERE o.date=?', [date]);
    setOrders(os.map(o => ({ ...o, items: items.filter(i => i.order_id === o.id), extras: ex.filter(e => e.order_id === o.id) })));
  };
  useEffect(() => { load(); }, [date]);
  useEffect(() => { loadCtx().then(setCtx); }, []);
  const day = useMemo(() => orders.reduce((t, o) => ({ n: t.n + o.items.reduce((a: number, i: any) => a + i.qty, 0), net: t.net + o.net, cost: t.cost + o.cost, disc: t.disc + o.discount_amt }), { n: 0, net: 0, cost: 0, disc: 0 }), [orders]);
  const shift = (n: number) => setD(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12));
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // ---------- باز کردن ویرایشگر ----------
  const costAt = (p: { recipe: any[]; cost_override: number | null; final: number }, ts: number) => productCostFor(ctx!, p, ts);
  const openNew = () => {
    if (!ctx) return; const isToday = jStr(new Date()) === date; const hm = isToday ? clock(new Date()) : '12:00'; const ts = tsOf(d, hm);
    setEd({ id: null, hm, pct: '0', rows: ctx.products.map(p => ({ product_id: p.id, name: p.name, price: p.sell_price, cost: costAt(p, ts), qty: 0, snap: false })), extras: [] as XRow[] });
  };
  const openOld = (o: any) => {
    if (!ctx) return; const ts = o.ts;
    const rows: Row[] = ctx.products.map(p => { const it = o.items.find((x: any) => x.product_id === p.id); return it ? { product_id: p.id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: it.qty, snap: true } : { product_id: p.id, name: p.name, price: p.sell_price, cost: costAt(p, ts), qty: 0, snap: false }; });
    o.items.filter((it: any) => !ctx.products.some(p => p.id === it.product_id)).forEach((it: any) => rows.push({ product_id: it.product_id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: it.qty, snap: true }));
    setEd({ id: o.id, legacy: o.legacy, hm: hhmm(ts), baseTs: ts, pct: String(o.discount_pct), rows, extras: o.extras.map((e: any) => ({ extra_id: e.extra_id, name: e.extra_name, qty: String(e.qty), unit: e.unit, rate: e.rate })) });
  };
  /** زمان سفارش: سفارش قبلی در روز خودش می‌ماند؛ سفارش جدید در روز انتخاب‌شده ثبت می‌شود */
  const tsFor = (e: any) => tsOf(e.id ? new Date(e.baseTs) : d, e.hm);
  // با عوض شدن ساعت سفارش، فقط ردیف‌های «تازه» با قیمت همان لحظه دوباره محاسبه می‌شوند؛ ردیف‌های ثبت‌شده‌ی قبلی snapshot خودشان را نگه می‌دارند
  useEffect(() => { if (!ed || !ctx) return; setEd((e: any) => e && ({ ...e, rows: e.rows.map((r: Row) => { if (r.snap) return r; const p = ctx.products.find(x => x.id === r.product_id); return p ? { ...r, cost: costAt(p, tsFor(e)) } : r; }) })); }, [ed?.hm]);

  const setQty = (pid: number, v: number) => setEd((e: any) => ({ ...e, rows: e.rows.map((r: Row) => r.product_id === pid ? { ...r, qty: Math.max(0, Math.min(9999, v || 0)) } : r) }));
  const addExtra = (x: any) => {
    const unit: U = x.unit === 'pack' ? (validPackSize(x.pack_size) ? 'piece' : 'pack') : baseUnit(x.unit);
    if (x.unit === 'pack' && !validPackSize(x.pack_size)) return alert('برای این مورد، «تعداد داخل هر بسته» ثبت نشده است؛ ابتدا آن را در بخش مواد اولیه ← موارد جانبی کامل کنید');
    const ts = tsFor(ed); const rate = ctx ? extraRateAt(ctx.hist, x.id, unit, ts) : null;
    setEd((e: any) => { const ex = e.extras.findIndex((r: XRow) => r.extra_id === x.id && r.unit === unit);
      return { ...e, extras: ex >= 0 ? e.extras.map((r: XRow, k: number) => k === ex ? { ...r, qty: String((num(r.qty) || 0) + 1) } : r) : [...e.extras, { extra_id: x.id, name: x.name, qty: '1', unit, rate }] }; });
  };
  const updExtra = (k: number, patch: Partial<XRow>) => setEd((e: any) => ({ ...e, extras: e.extras.map((r: XRow, j: number) => j === k ? { ...r, ...patch } : r) }));
  const changeUnit = (k: number, unit: U) => { const r = ed.extras[k]; updExtra(k, { unit, rate: r.extra_id != null && ctx ? extraRateAt(ctx.hist, r.extra_id, unit, tsFor(ed)) : null }); };

  // ---------- جمع‌ها ----------
  const pct = ed ? (String(ed.pct).trim() === '' ? 0 : num(ed.pct)) : 0; const pctOk = validPct(pct);
  const xCost = (r: XRow) => r.rate == null ? 0 : extraCost({ rate: r.rate, qty: num(r.qty) || 0 });
  const sold = ed ? ed.rows.filter((r: Row) => r.qty > 0) : [];
  const T = ed && pctOk ? orderTotals({ items: sold.map((r: Row) => ({ qty: r.qty, sell_price: r.price, unit_cost: r.cost })), extras: ed.extras.map((r: XRow) => ({ cost: xCost(r) })), discount_pct: pct }) : null;

  const save = async () => {
    if (!sold.length) return alert('هیچ محصولی انتخاب نشده است');
    if (!pctOk) return alert('درصد تخفیف باید عدد صحیح بین ۰ تا ۱۰۰ باشد');
    if (ed.extras.some((r: XRow) => !(num(r.qty) > 0))) return alert('مقدار همه‌ی موارد جانبی باید بیشتر از صفر باشد');
    if (ed.extras.some((r: XRow) => r.rate == null)) return alert('هزینه‌ی بعضی موارد جانبی قابل محاسبه نیست؛ واحد یا اطلاعات بسته‌بندی آن را بررسی کنید');
    const ts = tsFor(ed);
    const id = ed.id ?? ((await q('SELECT COALESCE(MAX(id),0)+1 id FROM orders'))[0].id as number);
    const { stmts } = buildOrderStmts({ id, isNew: !ed.id, ts, pct, rows: sold, extras: ed.extras.map((r: XRow) => ({ extra_id: r.extra_id, name: r.name, qty: num(r.qty), unit: r.unit, rate: r.rate as number })) });
    await tx(stmts);
    setEd(null); load();
  };
  const del = async () => { if (!confirm('این سفارش حذف شود؟')) return;
    await tx([{ statement: 'DELETE FROM order_items WHERE order_id=?', values: [ed.id] }, { statement: 'DELETE FROM order_extras WHERE order_id=?', values: [ed.id] }, { statement: 'DELETE FROM orders WHERE id=?', values: [ed.id] }]); setEd(null); load(); };
  const summary = (o: any) => o.items.map((i: any) => `${i.product_name}${i.qty > 1 ? ` ×${fa(i.qty)}` : ''}`).join('، ');

  return (<div className="space-y-3 pb-40">
    <div className="card flex items-center justify-between"><button onClick={() => shift(-1)}><ChevronRight /></button>
      <label className="font-bold relative">{faDate(date)}<input type="date" className="absolute inset-0 opacity-0" value={iso} onChange={e => e.target.value && setD(new Date(e.target.value + 'T12:00:00'))} /></label>
      <button onClick={() => shift(1)}><ChevronLeft /></button></div>
    {orders.map(o => (<button key={o.id} className="card w-full text-right space-y-1" onClick={() => openOld(o)}>
      <div className="flex justify-between items-center"><span className="text-xs text-muted">{o.legacy ? 'ثبت‌شده در نسخه قبل (کل روز)' : faDate(hhmm(o.ts))}</span>
        <span className="flex items-center gap-2">{o.discount_pct > 0 && <span className="text-xs px-2 py-0.5 rounded-btn bg-accent/15 text-accent">{fa(o.discount_pct)}٪ تخفیف</span>}<b>{fa(o.net)}</b></span></div>
      <div className="text-sm">{summary(o)}</div>
      {o.extras.length > 0 && <div className="text-xs text-muted">+ {o.extras.map((e: any) => e.extra_name).join('، ')}</div>}</button>))}
    {!orders.length && <p className="text-center text-muted py-10">برای این روز سفارشی ثبت نشده است</p>}
    <div className="fixed bottom-16 inset-x-0 px-4 pb-2"><div className="card max-w-xl mx-auto space-y-2">
      <div className="grid grid-cols-4 gap-1 text-center text-xs"><div>تعداد<br /><b>{fa(day.n)}</b></div><div>فروش<br /><b>{fa(day.net)}</b></div><div>هزینه<br /><b>{fa(day.cost)}</b></div><div>سود ناخالص<br /><b className="text-success">{fa(day.net - day.cost)}</b></div></div>
      <button className="btn w-full" onClick={openNew} disabled={!ctx}>+ سفارش جدید</button></div></div>

    {ed && ctx && <Modal title={ed.id ? 'ویرایش سفارش' : 'سفارش جدید'} onClose={() => setEd(null)}>
      {ed.legacy === 1 && <div className="text-xs text-muted">این رکورد، فروش یک روز کامل از نسخه‌ی قبلی است.</div>}
      <div className="flex items-center gap-2"><span className="text-sm text-muted">ساعت</span><input type="time" className="inp !w-32" value={ed.hm} onChange={e => setEd({ ...ed, hm: e.target.value })} /></div>
      <div className="relative"><Search className="absolute right-3 top-3.5 text-muted" size={18} /><input className="inp pr-10" placeholder="جستجوی محصول…" value={s} onChange={e => setS(e.target.value)} /></div>
      {ed.rows.filter((r: Row) => r.name.includes(s.trim()) || r.qty > 0).map((r: Row) => (<div key={r.product_id} className="card flex items-center gap-2">
        <div className="flex-1"><div className="font-bold">{r.name}</div><div className="text-xs text-muted">{fa(r.price)} تومان</div></div>
        <button className="btn2 !p-2" onClick={() => setQty(r.product_id, r.qty - 1)}><Minus size={18} /></button>
        <NumericInput className="w-12 text-center bg-transparent font-bold" value={r.qty === 0 ? '0' : String(r.qty)} onChange={v => setQty(r.product_id, num(v))} />
        <button className="btn !p-2" onClick={() => setQty(r.product_id, r.qty + 1)}><Plus size={18} /></button></div>))}
      <div className="font-bold">موارد جانبی</div>
      <div className="flex flex-wrap gap-2">{ctx.extras.map(x => <button key={x.id} className="btn2 !py-2 !px-3 text-sm" onClick={() => addExtra(x)}>+ {x.name}</button>)}
        {!ctx.extras.length && <span className="text-xs text-muted">موردی تعریف نشده (مواد اولیه ← موارد جانبی)</span>}</div>
      {ed.extras.map((r: XRow, k: number) => (<div key={k} className="card flex items-center gap-2"><span className="flex-1 text-sm">{r.name}{r.rate == null && <span className="block text-xs text-error">هزینه قابل محاسبه نیست</span>}</span>
        <NumericInput decimal className="inp !w-16" value={r.qty} onChange={v => updExtra(k, { qty: v })} />
        <select className="inp !w-24" value={r.unit} onChange={e => changeUnit(k, e.target.value as U)}>{(r.extra_id != null ? (() => { const x = ctx.extras.find(z => z.id === r.extra_id); return x ? compatibleUnits(x.unit as U).filter(u => u !== 'piece' || x.unit !== 'pack' || validPackSize(x.pack_size)) : [r.unit]; })() : [r.unit]).map(u => <option key={u} value={u}>{UNITS[u].l}</option>)}</select>
        <span className="text-xs text-muted w-14 text-left">{fa(xCost(r))}</span>
        <button onClick={() => setEd({ ...ed, extras: ed.extras.filter((_: any, j: number) => j !== k) })}><X size={18} className="text-error" /></button></div>))}
      <div className="font-bold">تخفیف</div>
      <div className="flex items-center gap-2 flex-wrap">{PCTS.map(p => <button key={p} className={`px-3 py-2 rounded-btn text-sm border ${pct === p ? 'bg-primary text-white border-primary' : 'bg-surface border-line'}`} onClick={() => setEd({ ...ed, pct: String(p) })}>{fa(p)}٪</button>)}
        <NumericInput className="inp !w-20" value={ed.pct} onChange={v => setEd({ ...ed, pct: v })} /><span className="text-sm">٪</span></div>
      {!pctOk && <div className="text-xs text-error">درصد تخفیف باید عدد صحیح بین ۰ تا ۱۰۰ باشد</div>}
      <div className="sticky bottom-0 -mx-4 px-4 pt-2 pb-1 bg-bg border-t border-line space-y-2">
        {T && <div className="text-sm space-y-0.5"><div className="flex justify-between"><span>مبلغ اولیه</span><span>{fa(T.gross)}</span></div>
          <div className="flex justify-between"><span>تخفیف ({fa(pct)}٪)</span><span>{T.discount_amt ? '−' : ''}{fa(T.discount_amt)}</span></div>
          <div className="flex justify-between font-bold"><span>مبلغ نهایی</span><span>{fa(T.net)}</span></div>
          <div className="flex justify-between text-muted"><span>هزینه (با موارد جانبی)</span><span>{fa(T.cost)}</span></div>
          <div className="flex justify-between"><span>سود ناخالص</span><b className={T.profit < 0 ? 'text-error' : 'text-success'}>{fa(T.profit)}</b></div></div>}
        <div className="flex gap-2"><button className="btn flex-1" onClick={save}>ذخیره سفارش</button>{ed.id && <button className="btn2" onClick={del}><Trash2 className="text-error" /></button>}</div></div>
    </Modal>}
  </div>);
}

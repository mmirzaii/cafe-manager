import { useMemo, useRef, useState } from 'react'; import { Minus, Plus, Search, ChevronRight, ChevronLeft, Trash2, X } from 'lucide-react';
import { q, tx } from '../lib/db'; import { loadCtx } from '../lib/data'; import { productCostFor } from '../lib/ctx'; import { buildOrderStmts, extraCost } from '../lib/orders';
import { nf, num, money, moneyDecimals } from '../lib/fmt'; import { INTERNAL_DP } from '../lib/precision'; import { Modal, NumericInput, EmptyState, Loading, ErrorState } from '../ui'; import { U, compatibleUnits, baseUnit, validPackSize } from '../lib/units';
import { extraRateAt, orderTotals, validPct } from '../lib/pricing'; import { addDays, clockOf, localizeDigits, todayIso, tsOfIso } from '../lib/dates';
import { t, errText } from '../i18n'; import { useSettings } from '../settings'; import { useDialogs } from '../dialogs'; import { useLoad } from '../hooks'; import { DatePicker } from '../DatePicker'; import { TimePicker } from '../TimePicker';
import { UnitPicker } from '../UnitPicker';

interface Row { product_id: number; name: string; price: number; cost: number; qty: number; snap: boolean; }
interface XRow { extra_id: number | null; name: string; qty: string; unit: U; rate: number | null; fresh?: boolean; }   // fresh = در همین ویرایش اضافه/عوض شده؛ قیمتش در لحظه‌ی ذخیره با تاریخچه تعیین می‌شود
const PCTS = [0, 10, 20, 50, 100];
export default function Sales() {
  const { dir, lang, date } = useSettings(); const { alert, confirm, toast } = useDialogs();
  const [day, setDay] = useState(todayIso()); const [ed, setEd] = useState<any>(null); const [s, setS] = useState('');
  const { data, loading, error, reload } = useLoad(async () => {
    const os = await q('SELECT * FROM orders WHERE day=? ORDER BY ts,id', [day]);
    const items = await q('SELECT i.* FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.day=?', [day]); const ex = await q('SELECT e.* FROM order_extras e JOIN orders o ON o.id=e.order_id WHERE o.day=?', [day]);
    return { orders: os.map(o => ({ ...o, items: items.filter(i => i.order_id === o.id), extras: ex.filter(e => e.order_id === o.id) })), ctx: await loadCtx() };
  }, [day]);
  const orders = data?.orders ?? [], ctx = data?.ctx;
  const dayTot = useMemo(() => orders.reduce((a, o) => ({ n: a.n + o.items.reduce((x: number, i: any) => x + i.qty, 0), net: a.net + o.net, cost: a.cost + o.cost }), { n: 0, net: 0, cost: 0 }), [orders]);
  const Prev = dir === 'rtl' ? ChevronRight : ChevronLeft, Next = dir === 'rtl' ? ChevronLeft : ChevronRight;
  /** لحظه‌ی سفارش: اگر کاربر ساعت را دستی عوض کرده، همان دقیقه؛ وگرنه ts اصلی سفارش (حفظ ثانیه/میلی‌ثانیه) و برای سفارش تازه‌ی امروز «همین لحظه».
   (کوتاه‌کردن به دقیقه باعث می‌شد سفارشِ چند ثانیه بعد از تغییر قیمت، با قیمت قبلی حساب شود) */
  const tsFor = (e: any) => (e.touched ? tsOfIso(e.day, ...(e.hm || '12:00').split(':').map(Number) as [number, number]) : (e.ts ?? Date.now()));
  const costAt = (p: any, ts: number) => productCostFor(ctx!, p, ts);

  const openNew = () => {
    if (!ctx) return; const live = day === todayIso(); const ts = live ? Date.now() : tsOfIso(day, 12, 0); const hm = clockOf(ts);
    setEd({ id: null, day, hm, ts: live ? null : ts, touched: false, pct: '0', rows: ctx.products.map(p => ({ product_id: p.id, name: p.name, price: p.sell_price, cost: costAt(p, ts), qty: 0, snap: false })), extras: [] as XRow[] });
  };
  const openOld = (o: any) => {
    if (!ctx) return;
    const rows: Row[] = ctx.products.map(p => { const it = o.items.find((x: any) => x.product_id === p.id); return it ? { product_id: p.id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: it.qty, snap: true } : { product_id: p.id, name: p.name, price: p.sell_price, cost: costAt(p, o.ts), qty: 0, snap: false }; });
    o.items.filter((it: any) => !ctx.products.some(p => p.id === it.product_id)).forEach((it: any) => rows.push({ product_id: it.product_id, name: it.product_name, price: it.sell_price, cost: it.unit_cost, qty: it.qty, snap: true }));   // محصول حذف‌شده: همان snapshot
    setEd({ id: o.id, legacy: o.legacy, day: o.day, hm: clockOf(o.ts), ts: o.ts, touched: false, pct: String(o.discount_pct), rows, extras: o.extras.map((e: any) => ({ extra_id: e.extra_id, name: e.extra_name, qty: String(e.qty), unit: e.unit, rate: e.rate })) });
  };
  /** با عوض شدن ساعت سفارش فقط ردیف‌های «تازه» با قیمت همان لحظه دوباره محاسبه می‌شوند؛ ردیف‌های ثبت‌شده‌ی قبلی snapshot خودشان را نگه می‌دارند */
  const setWhen = (patch: { day?: string; hm?: string }) => setEd((e: any) => { const n = { ...e, ...patch, touched: true }; const ts = tsFor(n); return { ...n, rows: e.rows.map((r: Row) => { if (r.snap) return r; const p = ctx!.products.find(x => x.id === r.product_id); return p ? { ...r, cost: costAt(p, ts) } : r; }) }; });
  const setQty = (pid: number, v: number) => setEd((e: any) => ({ ...e, rows: e.rows.map((r: Row) => r.product_id === pid ? { ...r, qty: Math.max(0, Math.min(9999, v || 0)) } : r) }));
  const addExtra = (x: any) => {
    if (x.unit === 'pack' && !validPackSize(x.pack_size)) return alert(t('sales.err.extraNoPack'));
    const unit: U = x.unit === 'pack' ? 'piece' : baseUnit(x.unit); const rate = extraRateAt(ctx!.hist, x.id, unit, tsFor(ed));
    setEd((e: any) => { const k = e.extras.findIndex((r: XRow) => r.extra_id === x.id && r.unit === unit); return { ...e, extras: k >= 0 ? e.extras.map((r: XRow, j: number) => j === k ? { ...r, qty: String((num(r.qty) || 0) + 1) } : r) : [...e.extras, { extra_id: x.id, name: x.name, qty: '1', unit, rate, fresh: true }] }; });
  };
  const updExtra = (k: number, patch: Partial<XRow>) => setEd((e: any) => ({ ...e, extras: e.extras.map((r: XRow, j: number) => j === k ? { ...r, ...patch } : r) }));
  const changeUnit = (k: number, unit: U) => { const r = ed.extras[k]; updExtra(k, { unit, fresh: true, rate: r.extra_id != null ? extraRateAt(ctx!.hist, r.extra_id, unit, tsFor(ed)) : null }); };

  const pct = ed ? (String(ed.pct).trim() === '' ? 0 : num(ed.pct)) : 0; const pctOk = validPct(pct);
  const xCost = (r: XRow) => (r.rate == null ? 0 : extraCost({ rate: r.rate, qty: num(r.qty) || 0 }, INTERNAL_DP));
  const sold: Row[] = ed ? ed.rows.filter((r: Row) => r.qty > 0) : [];
  const T = ed && pctOk ? orderTotals({ items: sold.map(r => ({ qty: r.qty, sell_price: r.price, unit_cost: r.cost })), extras: ed.extras.map((r: XRow) => ({ cost: xCost(r) })), discount_pct: pct }, moneyDecimals()) : null;
  const saving = useRef(false);   // لمس سریع/دوباره‌ی «ذخیره» نباید دو سفارش بسازد
  const save = async () => { if (saving.current) return; saving.current = true; try { await doSave(); } finally { saving.current = false; } };
  const doSave = async () => {
    if (!sold.length) return alert(t('sales.err.noProduct'));
    if (!pctOk) return alert(t('order.err.pct'));
    if (ed.extras.some((r: XRow) => !(num(r.qty) > 0))) return alert(t('sales.err.extraQty'));
    if (ed.extras.some((r: XRow) => r.rate == null)) return alert(t('sales.err.extraCost'));
    try {
      const id = ed.id ?? ((await q('SELECT COALESCE(MAX(id),0)+1 id FROM orders'))[0].id as number); const ts = tsFor(ed);
      const priced = sold.map(r => { if (r.snap) return r; const p = ctx!.products.find(x => x.id === r.product_id); return p ? { ...r, cost: costAt(p, ts) } : r; });   // ردیف‌های تازه با قیمت لحظه‌ی نهایی ذخیره
      const { stmts } = buildOrderStmts({ id, isNew: !ed.id, ts, pct, dp: moneyDecimals(), rows: priced, extras: ed.extras.map((r: XRow) => ({ extra_id: r.extra_id, name: r.name, qty: num(r.qty), unit: r.unit, rate: (r.fresh && r.extra_id != null ? extraRateAt(ctx!.hist, r.extra_id, r.unit, ts) : r.rate) as number })) });
      await tx(stmts); setEd(null); toast(t('common.saved')); reload();
    } catch (e) { await alert(t('common.saveFailed', { reason: errText(e) })); }
  };
  const del = async () => { if (!(await confirm(t('sales.confirmDelete'), { danger: true }))) return;
    await tx([{ statement: 'DELETE FROM order_items WHERE order_id=?', values: [ed.id] }, { statement: 'DELETE FROM order_extras WHERE order_id=?', values: [ed.id] }, { statement: 'DELETE FROM orders WHERE id=?', values: [ed.id] }]); setEd(null); toast(t('common.deleted')); reload(); };
  const summary = (o: any) => o.items.map((i: any) => `${i.product_name}${i.qty > 1 ? ` ×${nf(i.qty)}` : ''}`).join(lang === 'fa' ? '، ' : ', ');

  return (<div className="space-y-3 pb-44">
    <div className="card flex items-center justify-between gap-2"><button className="icon-btn" aria-label={t('sales.prevDay')} onClick={() => setDay(addDays(day, -1))}><Prev /></button>
      <div className="flex-1 text-center"><div className="max-w-[12rem] mx-auto"><DatePicker label={t('sales.pickDay')} value={day} onChange={setDay} /></div><div className="text-xs text-muted mt-1">{date(day, 'weekday')}</div></div>
      <button className="icon-btn" aria-label={t('sales.nextDay')} onClick={() => setDay(addDays(day, 1))}><Next /></button></div>
    {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Loading /> : <>
      {orders.map(o => (<button key={o.id} className="card w-full text-start space-y-1" onClick={() => openOld(o)}>
        <div className="flex justify-between items-center"><span className="text-xs text-muted">{o.legacy ? t('sales.legacy') : localizeDigits(clockOf(o.ts), lang)}</span>
          <span className="flex items-center gap-2">{o.discount_pct > 0 && <span className="text-xs px-2 py-0.5 rounded-btn bg-accent/15 text-accent">{t('sales.discountBadge', { pct: nf(o.discount_pct) })}</span>}<b>{money(o.net)}</b></span></div>
        <div className="text-sm">{summary(o)}</div>
        {o.extras.length > 0 && <div className="text-xs text-muted">+ {o.extras.map((e: any) => e.extra_name).join(lang === 'fa' ? '، ' : ', ')}</div>}</button>))}
      {!orders.length && <EmptyState text={t('sales.empty')} hint={t('sales.emptyHint')} />}</>}
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] inset-x-0 px-4"><div className="card max-w-xl mx-auto space-y-2 !shadow-[0_-4px_16px_rgba(60,35,15,.12)]">
      <div className="grid grid-cols-4 gap-1 text-center text-xs"><div>{t('sales.count')}<br /><b>{nf(dayTot.n)}</b></div><div>{t('sales.sales')}<br /><b>{money(dayTot.net)}</b></div><div>{t('sales.cost')}<br /><b>{money(dayTot.cost)}</b></div><div>{t('sales.gross')}<br /><b className="text-success">{money(dayTot.net - dayTot.cost)}</b></div></div>
      <button className="btn w-full" onClick={openNew} disabled={!ctx}><Plus size={18} />{t('sales.new')}</button></div></div>

    {ed && ctx && <Modal title={t(ed.id ? 'sales.edit' : 'sales.new')} onClose={() => setEd(null)}>
      {ed.legacy === 1 && <div className="text-xs text-muted">{t('sales.legacyNote')}</div>}
      <div className="grid grid-cols-2 gap-2">
        <div><div className="text-xs text-muted mb-1">{t('sales.date')}</div><DatePicker label={t('sales.date')} value={ed.day} onChange={iso => setWhen({ day: iso })} /></div>
        <div><div className="text-xs text-muted mb-1">{t('sales.time')}</div><TimePicker label={t('sales.time')} value={ed.hm} onChange={hm => setWhen({ hm })} /></div></div>
      <div className="relative"><Search className="absolute start-3 top-3.5 text-muted" size={18} /><input className="inp ps-10" aria-label={t('sales.searchProduct')} placeholder={t('sales.searchProduct')} value={s} onChange={e => setS(e.target.value)} /></div>
      {ed.rows.filter((r: Row) => r.name.includes(s.trim()) || r.qty > 0).map((r: Row) => (<div key={r.product_id} className="card flex items-center gap-2 !p-3">
        <div className="flex-1"><div className="font-bold">{r.name}</div><div className="text-xs text-muted">{money(r.price)}</div></div>
        <button className="btn2 !p-2 !min-w-[var(--touch)]" aria-label={t('sales.dec', { name: r.name })} onClick={() => setQty(r.product_id, r.qty - 1)}><Minus size={18} /></button>
        <NumericInput className="w-12 text-center bg-transparent font-bold" aria-label={r.name} value={r.qty === 0 ? '0' : String(r.qty)} onChange={v => setQty(r.product_id, num(v))} />
        <button className="btn !p-2 !min-w-[var(--touch)]" aria-label={t('sales.inc', { name: r.name })} onClick={() => setQty(r.product_id, r.qty + 1)}><Plus size={18} /></button></div>))}
      <h3 className="font-bold">{t('sales.extras')}</h3>
      <div className="flex flex-wrap gap-2">{ctx.extras.map(x => <button key={x.id} className="chip bg-surface border-line" onClick={() => addExtra(x)}>+ {x.name}</button>)}
        {!ctx.extras.length && <span className="text-xs text-muted">{t('sales.noExtras')}</span>}</div>
      {ed.extras.map((r: XRow, k: number) => { const x = r.extra_id != null ? ctx.extras.find(z => z.id === r.extra_id) : null; const units: U[] = x ? compatibleUnits(x.unit as U).filter(u => u !== 'piece' || x.unit !== 'pack' || validPackSize(x.pack_size)) : [r.unit];
        return (<div key={k} className="card flex items-center gap-2 !p-3"><span className="flex-1 text-sm">{r.name}{r.rate == null && <span className="block text-xs text-error">{t('sales.extraNoCost')}</span>}</span>
          <NumericInput decimal aria-label={t('prod.qty')} className="inp !w-16" value={r.qty} onChange={v => updExtra(k, { qty: v })} />
          <UnitPicker className="!w-24" label={t('ing.unit')} value={r.unit} options={units} onChange={u => changeUnit(k, u)} />
          <span className="text-xs text-muted w-14 text-end">{money(xCost(r))}</span>
          <button className="icon-btn" aria-label={t('common.delete')} onClick={() => setEd({ ...ed, extras: ed.extras.filter((_: any, j: number) => j !== k) })}><X size={18} className="text-error" /></button></div>); })}
      <h3 className="font-bold">{t('sales.discount')}</h3>
      <div className="flex items-center gap-2 flex-wrap">{PCTS.map(p => <button key={p} className={`chip ${pct === p ? 'bg-primary text-white border-primary' : 'bg-surface border-line'}`} onClick={() => setEd({ ...ed, pct: String(p) })}>{nf(p)}%</button>)}
        <NumericInput className="inp !w-20" aria-label={t('sales.discount')} value={ed.pct} onChange={v => setEd({ ...ed, pct: v })} /><span className="text-sm">%</span></div>
      {!pctOk && <div role="alert" className="text-xs text-error">{t('order.err.pct')}</div>}
      <div className="sticky bottom-0 -mx-4 px-4 pt-2 pb-1 bg-bg border-t border-line space-y-2">
        {T && <div className="text-sm space-y-0.5"><div className="flex justify-between"><span>{t('sales.subtotal')}</span><span>{money(T.gross)}</span></div>
          <div className="flex justify-between"><span>{t('sales.discountLine', { pct: nf(pct) })}</span><span>{T.discount_amt ? '−' : ''}{money(T.discount_amt)}</span></div>
          <div className="flex justify-between font-bold"><span>{t('sales.total')}</span><span>{money(T.net)}</span></div>
          <div className="flex justify-between text-muted"><span>{t('sales.costWithExtras')}</span><span>{money(T.cost)}</span></div>
          <div className="flex justify-between"><span>{t('sales.gross')}</span><b className={T.profit < 0 ? 'text-error' : 'text-success'}>{money(T.profit)}</b></div></div>}
        <div className="flex gap-2"><button className="btn flex-1" onClick={save}>{t('sales.save')}</button>{ed.id && <button className="btn2" aria-label={t('common.delete')} onClick={del}><Trash2 className="text-error" /></button>}</div></div>
    </Modal>}
  </div>);
}

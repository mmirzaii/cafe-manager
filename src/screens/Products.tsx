import { useState } from 'react'; import { Plus, Search, RotateCcw, Trash2 } from 'lucide-react';
import { q, tx } from '../lib/db'; import { loadProducts, Product } from '../lib/data'; import { U, Spec, compatibleUnits, lineCost, validPackSize } from '../lib/units';
import { nd, num, money, moneyDecimals } from '../lib/fmt'; import { roundTo, INTERNAL_DP } from '../lib/precision'; import { Modal, Field, NumericInput, EmptyState, Loading, ErrorState } from '../ui'; import { t, errText } from '../i18n'; import { useDialogs } from '../dialogs'; import { useLoad } from '../hooks';
import { UnitPicker } from '../UnitPicker';
export default function Products() {
  const dp = moneyDecimals();
  const { alert, confirm, toast } = useDialogs(); const [s, setS] = useState(''); const [ed, setEd] = useState<any>(null); const [pick, setPick] = useState(false); const [ps2, setPs2] = useState('');
  const { data, loading, error, reload } = useLoad(async () => ({ ps: await loadProducts(), ings: await q('SELECT * FROM ingredients WHERE active=1 ORDER BY name') }), []);
  const ps: Product[] = data?.ps ?? [], ings: any[] = data?.ings ?? [];
  const lc = (it: any) => { const i = ings.find(x => x.id === it.ingredient_id); return i && num(it.qty) > 0 ? lineCost(i as Spec, num(it.qty), it.unit, INTERNAL_DP) : 0; };   // null = قابل محاسبه نیست (مثلاً تعداد داخل بسته ثبت نشده)
  const calc = (items: any[]) => roundTo(items.reduce((a, it) => a + (lc(it) ?? 0), 0), INTERNAL_DP);   // جمع بدون گرد‌کردن هر ماده؛ فقط حذف خطای ممیز شناور
  const open = (p?: Product) => setEd(p ? { id: p.id, name: p.name, price: String(roundTo(p.sell_price, dp)), override: p.cost_override == null ? '' : String(roundTo(p.cost_override, dp)), items: p.items.map(i => ({ ingredient_id: i.ingredient_id, qty: String(i.qty), unit: i.unit })) } : { name: '', price: '', override: '', items: [] });
  const save = async () => {
    const price = roundTo(num(ed.price), dp); if (!ed.name.trim() || !(price >= 0)) return alert(t('prod.err.invalid'));
    if (ed.items.some((i: any) => !(num(i.qty) > 0))) return alert(t('prod.err.qty'));
    if (ed.override === '' && ed.items.some((i: any) => lc(i) == null)) return alert(t('prod.err.uncalculable'));
    const ov = ed.override === '' ? null : roundTo(num(ed.override), dp);
    try {
      const id: number = ed.id ?? (await q('SELECT COALESCE(MAX(id),0)+1 id FROM products'))[0].id;      // محصول و دستور پخت در یک تراکنش اتمیک
      await tx([ed.id ? { statement: 'UPDATE products SET name=?,sell_price=?,cost_override=? WHERE id=?', values: [ed.name.trim(), price, ov, id] } : { statement: 'INSERT INTO products(id,name,sell_price,cost_override) VALUES(?,?,?,?)', values: [id, ed.name.trim(), price, ov] },
        { statement: 'DELETE FROM recipe_items WHERE product_id=?', values: [id] }, ...ed.items.map((i: any) => ({ statement: 'INSERT INTO recipe_items(product_id,ingredient_id,qty,unit) VALUES(?,?,?,?)', values: [id, i.ingredient_id, num(i.qty), i.unit] }))]);
      setEd(null); toast(t('common.saved')); reload();
    } catch (e) { await alert(t('common.saveFailed', { reason: errText(e) })); }
  };
  const del = async () => { if (!(await confirm(t('prod.confirmDelete'), { danger: true }))) return;
    const [u] = await q('SELECT COUNT(*) c FROM order_items WHERE product_id=?', [ed.id]);
    await tx(u.c > 0 ? [{ statement: 'UPDATE products SET active=0 WHERE id=?', values: [ed.id] }] : [{ statement: 'DELETE FROM recipe_items WHERE product_id=?', values: [ed.id] }, { statement: 'DELETE FROM products WHERE id=?', values: [ed.id] }]);
    setEd(null); toast(t('common.deleted')); reload(); };
  const c = ed ? calc(ed.items) : 0, fin = ed ? (ed.override === '' ? c : roundTo(num(ed.override), dp) || 0) : 0, sp = ed ? roundTo(num(ed.price), dp) || 0 : 0, profit = roundTo(sp - fin, INTERNAL_DP);
  const upd = (k: number, patch: any) => { const a = [...ed.items]; a[k] = { ...a[k], ...patch }; setEd({ ...ed, items: a }); };
  const list = ps.filter(p => p.name.includes(s.trim()));
  return (<div className="space-y-3">
    <div className="flex gap-2"><div className="relative flex-1"><Search className="absolute start-3 top-3.5 text-muted" size={18} /><input className="inp ps-10" aria-label={t('prod.search')} placeholder={t('prod.search')} value={s} onChange={e => setS(e.target.value)} /></div>
      <button className="btn" aria-label={t('prod.new')} onClick={() => open()}><Plus /></button></div>
    {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Loading /> : <>
      {list.map(p => (<button key={p.id} className="card w-full text-start" onClick={() => open(p)}>
        <div className="font-bold">{p.name}</div><div className="text-sm text-muted">{t('prod.line', { price: money(p.sell_price), cost: money(p.final), profit: money(p.sell_price - p.final) })}</div></button>))}
      {!list.length && <EmptyState text={t('prod.empty')} />}</>}
    {ed && <Modal title={t(ed.id ? 'prod.edit' : 'prod.new')} onClose={() => setEd(null)}>
      <Field label={t('prod.name')}><input className="inp" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} /></Field>
      <Field label={t('prod.price')}><NumericInput decimal={dp > 0} maxDecimals={dp} value={ed.price} onChange={v => setEd({ ...ed, price: v })} /></Field>
      <h3 className="font-bold">{t('prod.recipe')}</h3>
      {ed.items.map((it: any, k: number) => { const i = ings.find(x => x.id === it.ingredient_id); return (<div key={k} className="flex gap-2 items-center">
        <span className="flex-1 text-sm">{i?.name ?? '—'}</span>
        <NumericInput decimal aria-label={t('prod.qty')} className="inp !w-20" value={it.qty} onChange={v => upd(k, { qty: v })} />
        <UnitPicker className="!w-28" label={t('ing.unit')} value={it.unit} options={i ? compatibleUnits(i.unit as U).filter(u => u !== 'piece' || i.unit !== 'pack' || validPackSize(i.pack_size)) : []} onChange={u => upd(k, { unit: u })} />
        <button className="icon-btn" aria-label={t('common.delete')} onClick={() => setEd({ ...ed, items: ed.items.filter((_: any, j: number) => j !== k) })}><Trash2 size={18} className="text-error" /></button></div>); })}
      <button className="btn2 w-full" onClick={() => setPick(true)}>{t('prod.addIngredient')}</button>
      <div className="card space-y-2 text-sm !shadow-none border border-line">{ed.items.some((it: any) => lc(it) == null) && <div className="text-xs text-error">{t('prod.warnUncalculable')}</div>}
        <div className="flex justify-between"><span>{t('prod.calcCost')}</span><b>{money(c)}</b></div>
        <div className="flex items-center gap-2"><span className="flex-1">{t('prod.finalCost')}</span><NumericInput decimal={dp > 0} maxDecimals={dp} className="inp !w-32" placeholder={nd(c)} value={ed.override} onChange={v => setEd({ ...ed, override: v })} />
          <button className="icon-btn" title={t('prod.reset')} aria-label={t('prod.reset')} onClick={() => setEd({ ...ed, override: '' })}><RotateCcw size={18} /></button></div>
        <div className="text-xs text-muted">{ed.override === '' ? t('prod.autoCost') : t('prod.manualCost')}</div>
        <div className="flex justify-between"><span>{t('prod.profitEach')}</span><b className={profit < 0 ? 'text-error' : 'text-success'}>{money(profit)}</b></div>
        <div className="flex justify-between"><span>{t('prod.margin')}</span><b>{sp ? nd((profit / sp) * 100) : nd(0)}%</b></div></div>
      <button className="btn w-full" onClick={save}>{t('common.save')}</button>{ed.id && <button className="btn2 w-full text-error" onClick={del}>{t('prod.delete')}</button>}</Modal>}
    {pick && <Modal title={t('prod.pickIngredient')} onClose={() => setPick(false)}><input className="inp" placeholder={t('common.search')} value={ps2} onChange={e => setPs2(e.target.value)} />
      {ings.filter(i => i.name.includes(ps2.trim())).map(i => (<button key={i.id} className="card w-full text-start" onClick={() => { setEd({ ...ed, items: [...ed.items, { ingredient_id: i.id, qty: '', unit: i.unit === 'pack' && validPackSize(i.pack_size) ? 'piece' : i.unit }] }); setPick(false); setPs2(''); }}>{i.name}</button>))}</Modal>}
  </div>);
}

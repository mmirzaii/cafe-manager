import { useState } from 'react'; import { Plus, Search, AlertTriangle } from 'lucide-react';
import { q, tx } from '../lib/db'; import { UNITS, U, Spec, compatible, costPerBase, unitRate, baseUnit, validPackSize, specComplete } from '../lib/units';
import { nf, nd, num, money, moneyRate, moneyDecimals } from '../lib/fmt'; import { roundTo } from '../lib/precision'; import { Modal, Field, NumericInput, Seg, EmptyState, Loading, ErrorState } from '../ui'; import { buildItemSaveStmts } from '../lib/orders';
import { t, unitLabel, TKey, errText } from '../i18n'; import { useSettings } from '../settings'; import { useDialogs } from '../dialogs'; import { useLoad } from '../hooks'; import { isoOfTs, clockOf, localizeDigits } from '../lib/dates';
import { CoffeeBean } from '../icons';
import { UnitPicker } from '../UnitPicker';
type Kind = 'ingredient' | 'extra';
const TABLE: Record<Kind, string> = { ingredient: 'ingredients', extra: 'extras' };
const specOf = (e: any, dp: number): Spec => ({ price: roundTo(num(e.price), dp), qty: num(e.qty), unit: e.unit as U, pack_size: e.unit === 'pack' ? (e.pack === '' ? null : num(e.pack)) : null });
const baseName = (u: U) => t(`unit.base.${baseUnit(u)}` as TKey);

/** مواد اولیه و موارد جانبی با یک فرم یکسان. هر تغییر قیمت/مقدار/واحد/تعداد داخل بسته در «تاریخچه قیمت» با زمان شروع اعتبار ثبت می‌شود. */
export default function Ingredients() {
  const [kind, setKind] = useState<Kind>('ingredient'); const T = TABLE[kind]; const { date, lang } = useSettings(); const dp = moneyDecimals(); const { alert, confirm, toast } = useDialogs();
  const [s, setS] = useState(''); const [ed, setEd] = useState<any>(null); const [hist, setHist] = useState<any[]>([]);
  const { data: rows = [], loading, error, reload } = useLoad(() => q(`SELECT * FROM ${T} WHERE active=1 ORDER BY name`), [kind]);
  const when = (ts: number) => `${date(isoOfTs(ts))} ${localizeDigits(clockOf(ts), lang)}`;
  const open = async (r?: any) => {
    setEd(r ? { id: r.id, name: r.name, price: String(roundTo(r.price, dp)), qty: String(r.qty), unit: r.unit, pack: r.pack_size == null ? '' : String(r.pack_size) } : { name: '', price: '', qty: '', unit: kind === 'extra' ? 'pack' : 'g', pack: '' });
    setHist(r ? await q('SELECT * FROM price_history WHERE item_type=? AND item_id=? ORDER BY effective_at DESC,id DESC', [kind, r.id]) : []);
  };
  const sp = ed ? specOf(ed, dp) : null;
  const save = async () => {
    const name = ed.name.trim(), spec = specOf(ed, dp);
    if (!name || !(spec.price >= 0) || !(spec.qty > 0)) return alert(t('ing.err.invalid'));
    if (ed.unit === 'pack' && !validPackSize(spec.pack_size)) return alert(t('ing.err.packSize'));
    try {
      const now = Date.now();
      if (ed.id) {
        const used = await q(kind === 'ingredient' ? 'SELECT DISTINCT unit FROM recipe_items WHERE ingredient_id=?' : 'SELECT DISTINCT unit FROM order_extras WHERE extra_id=?', [ed.id]);   // سفارش‌های قبلی snapshot دارند
        if (used.some(r => !compatible(ed.unit, r.unit))) return alert(t(kind === 'ingredient' ? 'ing.err.unitConflictIng' : 'ing.err.unitConflictExtra'));
        const h = await q('SELECT effective_at FROM price_history WHERE item_type=? AND item_id=?', [kind, ed.id]);
        const [old] = await q(`SELECT * FROM ${T} WHERE id=?`, [ed.id]);
        await tx(buildItemSaveStmts(kind, T, { id: ed.id, name, spec }, old, h, now));
      } else await tx(buildItemSaveStmts(kind, T, { id: null, name, spec }, null, [], now));
      setEd(null); toast(t('common.saved')); reload();
    } catch (e) { await alert(t('common.saveFailed', { reason: errText(e) })); }
  };
  const del = async () => {
    if (!(await confirm(t('ing.confirmDelete', { name: ed.name }), { danger: true }))) return;
    const [u] = await q(kind === 'ingredient' ? 'SELECT COUNT(*) c FROM recipe_items WHERE ingredient_id=?' : 'SELECT COUNT(*) c FROM order_extras WHERE extra_id=?', [ed.id]);
    await tx(u.c > 0 ? [{ statement: `UPDATE ${T} SET active=0 WHERE id=?`, values: [ed.id] }]     // استفاده‌شده: فقط غیرفعال (سوابق سفارش‌ها دست‌نخورده)
      : [{ statement: `DELETE FROM ${T} WHERE id=?`, values: [ed.id] }, { statement: 'DELETE FROM price_history WHERE item_type=? AND item_id=?', values: [kind, ed.id] }]);
    setEd(null); toast(t('common.deleted')); reload();
  };
  const sub = (r: any) => (r.unit === 'pack' && !validPackSize(r.pack_size) ? null : costPerBase(r as Spec));
  const list = rows.filter(r => r.name.includes(s.trim()));
  return (<div className="space-y-3">
    <Seg label={t('nav.ingredients')} value={kind} onChange={v => { setKind(v as Kind); setS(''); }} items={[['ingredient', t('ing.tabIngredients')], ['extra', t('ing.tabExtras')]]} />
    <div className="flex gap-2"><div className="relative flex-1"><Search className="absolute start-3 top-3.5 text-muted" size={18} />
      <input className="inp ps-10" aria-label={t('common.search')} placeholder={t('common.search')} value={s} onChange={e => setS(e.target.value)} /></div>
      <button className="btn" aria-label={t(kind === 'extra' ? 'ing.newExtra' : 'ing.newIngredient')} onClick={() => open()}><Plus /></button></div>
    {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Loading /> : <>
      {list.map(r => (<button key={r.id} className="card w-full text-start space-y-0.5" onClick={() => open(r)}>
        <div className="font-bold">{r.name}</div>
        <div className="text-sm text-muted">{t('ing.priceLine', { price: money(r.price), qty: nd(r.qty), unit: unitLabel(r.unit) })}{r.unit === 'pack' && r.pack_size ? ` ${t('ing.packLine', { n: nf(r.pack_size) })}` : ''}</div>
        {sub(r) != null ? <div className="text-xs text-accent">{t('ing.perBase', { price: moneyRate(sub(r)!), unit: baseName(r.unit) })}</div>
          : <div className="text-xs text-error flex items-center gap-1"><AlertTriangle size={14} />{t('ing.noPackSize')}</div>}</button>))}
      {!list.length && <EmptyState text={t(kind === 'extra' ? 'ing.emptyExtras' : 'ing.emptyIngredients')} />}</>}
    {ed && sp && <Modal title={t(ed.id ? (kind === 'extra' ? 'ing.editExtra' : 'ing.editIngredient') : (kind === 'extra' ? 'ing.newExtra' : 'ing.newIngredient'))} onClose={() => setEd(null)}>
      <Field label={t('ing.name')}><input className="inp" value={ed.name} onChange={e => setEd({ ...ed, name: e.target.value })} /></Field>
      <Field label={t('ing.price')}><NumericInput decimal={dp > 0} maxDecimals={dp} value={ed.price} onChange={v => setEd({ ...ed, price: v })} /></Field>
      <div className="flex gap-2"><div className="flex-1"><Field label={t('ing.qty')}><NumericInput decimal value={ed.qty} onChange={v => setEd({ ...ed, qty: v })} /></Field></div>
        <div className="flex-1"><Field label={t('ing.unit')}><UnitPicker label={t('ing.unit')} value={ed.unit} options={Object.keys(UNITS) as U[]} onChange={u => setEd({ ...ed, unit: u })} /></Field></div></div>
      {ed.unit === 'pack' && <Field label={t('ing.packSize')} hint={t('ing.packSizeHint')}><NumericInput value={ed.pack} onChange={v => setEd({ ...ed, pack: v })} placeholder={t('ing.packSizePh')} /></Field>}
      <div className="card text-sm space-y-1 !shadow-none border border-line">
        {sp.unit === 'pack' ? (specComplete(sp) && sp.price >= 0
          ? <><div className="flex justify-between"><span>{t('ing.perPack')}</span><b>{moneyRate(unitRate(sp, 'pack') ?? 0)}</b></div>
            <div className="flex justify-between"><span>{t('ing.perPiece')}</span><b className="text-accent">{moneyRate(unitRate(sp, 'piece') ?? 0)}</b></div></>
          : <div className="text-muted">{t('ing.previewPackHint')}</div>)
          : (specComplete(sp) && sp.price >= 0
            ? <div className="flex justify-between"><span>{t('ing.perBaseLabel', { unit: baseName(sp.unit) })}</span><b className="text-accent">{moneyRate(costPerBase(sp) ?? 0)}</b></div>
            : <div className="text-muted">{t('ing.previewHint', { unit: baseName(sp.unit) })}</div>)}
      </div>
      <button className="btn w-full" onClick={save}>{t('common.save')}</button>
      {ed.id && <button className="btn2 w-full text-error" onClick={del}>{t('common.delete')}</button>}
      {hist.length > 0 && <details className="card text-sm !shadow-none border border-line"><summary className="font-bold cursor-pointer min-h-[var(--touch)] flex items-center">{t('ing.history', { n: nf(hist.length) })}</summary>
        <div className="space-y-1 mt-2">{hist.map(h => <div key={h.id} className="flex justify-between gap-2"><span className="text-muted">{when(h.effective_at)}</span>
          <span>{t('ing.priceLine', { price: money(h.price), qty: nd(h.qty), unit: unitLabel(h.unit) })}{h.pack_size ? ` ${t('ing.packLineShort', { n: nf(h.pack_size) })}` : ''}</span></div>)}</div></details>}
    </Modal>}
    {!ed && kind === 'ingredient' && !rows.length && !loading && !error && <div className="text-center text-muted"><CoffeeBean className="mx-auto opacity-30" size={40} /></div>}
  </div>);
}

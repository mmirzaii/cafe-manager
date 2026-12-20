import { useState } from 'react'; import { ChevronLeft, ChevronRight } from 'lucide-react';
import { q } from '../lib/db'; import { nf, nd, money } from '../lib/fmt'; import { Stat, Loading, ErrorState, EmptyState } from '../ui'; import { PRODUCT_SQL } from '../lib/reports'; import { agg } from './Dashboard';
import { CompareChart } from '../charts'; import { DatePicker } from '../DatePicker'; import { useLoad } from '../hooks'; import { useSettings } from '../settings'; import { t } from '../i18n';
import { addDays, monthOfIso, monthRangeIso, shiftMonth, todayIso, ymdIn, monthTitle } from '../lib/dates'; import { toSeries } from '../lib/series'; import BackupCard from './BackupCard';
type Range = { from: string; to: string };
export default function Reports() {
  const { calendar, lang, dir } = useSettings(); const today = todayIso();
  const [r, setR] = useState<Range>(() => { const [from, to] = monthOfIso(calendar, today).range; return { from, to }; });
  const valid = r.from <= r.to;                                                       // بازه‌ی نامعتبر هرگز اجرا نمی‌شود
  const { data, loading, error, reload } = useLoad(async () => {
    if (!valid) return null; const days = await agg(r.from, r.to); const prods = await q(PRODUCT_SQL, [r.from, r.to]);
    return { days, prods, series: toSeries(days, r.from, r.to, calendar, lang) };
  }, [r.from, r.to, calendar, lang]);
  const month = (delta: number) => { const c = ymdIn(calendar, r.from); const n = shiftMonth(c.y, c.m, delta); const [from, to] = monthRangeIso(calendar, n.y, n.m); setR({ from, to }); };
  const preset = (n: number) => setR({ from: addDays(today, -(n - 1)), to: today });
  const cur = ymdIn(calendar, r.from); const Prev = dir === 'rtl' ? ChevronRight : ChevronLeft, Next = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const t0 = (data?.days ?? []).reduce((s, x) => ({ n: s.n + x.n, rev: s.rev + x.rev, cost: s.cost + x.cost, disc: s.disc + x.disc }), { n: 0, rev: 0, cost: 0, disc: 0 }); const gp = t0.rev - t0.cost; const prods = data?.prods ?? [];
  return (<div className="space-y-3">
    <div className="card space-y-3">
      <div className="flex items-center justify-between"><button className="icon-btn" aria-label={t('reports.prevMonth')} onClick={() => month(-1)}><Prev /></button>
        <b>{monthTitle(calendar, lang, cur.y, cur.m)}</b><button className="icon-btn" aria-label={t('reports.nextMonth')} onClick={() => month(1)}><Next /></button></div>
      <div className="grid grid-cols-2 gap-2">
        <div><div className="text-xs text-muted mb-1">{t('reports.from')}</div><DatePicker label={t('reports.from')} value={r.from} max={r.to} onChange={from => setR({ ...r, from })} /></div>
        <div><div className="text-xs text-muted mb-1">{t('reports.to')}</div><DatePicker label={t('reports.to')} value={r.to} min={r.from} onChange={to => setR({ ...r, to })} /></div></div>
      <div className="flex gap-2 flex-wrap"><button className="chip bg-surface border-line" onClick={() => preset(7)}>{t('reports.last7')}</button><button className="chip bg-surface border-line" onClick={() => preset(30)}>{t('reports.last30')}</button>
        <button className="chip bg-surface border-line" onClick={() => { const [from, to] = monthOfIso(calendar, today).range; setR({ from, to }); }}>{t('reports.thisMonth')}</button></div>
      {!valid && <p role="alert" className="text-sm text-error">{t('reports.rangeInvalid')}</p>}</div>
    {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Loading /> : valid && data && (<>
      <div className="grid grid-cols-2 gap-3"><Stat label={t('reports.sales')} value={money(t0.rev)} /><Stat label={t('reports.cost')} value={money(t0.cost)} /><Stat label={t('reports.gross')} value={money(gp)} tone="text-success" />
        <Stat label={t('reports.margin')} value={(t0.rev ? nd((gp / t0.rev) * 100) : nd(0)) + '%'} /><Stat label={t('reports.count')} value={nf(t0.n)} /><Stat label={t('reports.discounts')} value={money(t0.disc)} /></div>
      <div className="card"><div className="text-sm text-muted mb-1">{t('reports.chartTitle')}</div><CompareChart data={data.series} /></div>
      <div className="card"><h2 className="font-bold">{t('reports.top')}</h2>{prods.length ? [...prods].sort((x, y) => y.n - x.n).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1.5 border-b border-line/60 last:border-0"><span>{p.name}</span><span>{t('reports.pcs', { n: nf(p.n) })}</span></div>) : <EmptyState text={t('reports.noSales')} />}</div>
      <div className="card"><h2 className="font-bold">{t('reports.topProfit')}</h2>{prods.length ? [...prods].sort((x, y) => y.profit - x.profit).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1.5 border-b border-line/60 last:border-0"><span>{p.name}</span><span>{money(p.profit)}</span></div>) : <EmptyState text={t('reports.noSales')} />}</div></>)}
    <BackupCard />
  </div>);
}

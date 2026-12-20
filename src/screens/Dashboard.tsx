import { q } from '../lib/db'; import { nf, money } from '../lib/fmt'; import { Stat, PageTitle, Loading, ErrorState } from '../ui'; import { AGG_SQL } from '../lib/reports';
import { TrendChart } from '../charts'; import { useLoad } from '../hooks'; import { useSettings } from '../settings'; import { t } from '../i18n';
import { monthOfIso, todayIso } from '../lib/dates'; import { toSeries, lastDaysRange, DayRow } from '../lib/series';
export const agg = (a: string, b: string): Promise<DayRow[]> => q(AGG_SQL, [a, b]);
const sum = (r: DayRow[]) => r.reduce((s, x) => ({ n: s.n + x.n, rev: s.rev + x.rev, cost: s.cost + x.cost, disc: s.disc + x.disc }), { n: 0, rev: 0, cost: 0, disc: 0 });
export default function Dashboard({ go }: { go: (t: string) => void }) {
  const { calendar, lang, date } = useSettings(); const today = todayIso();
  const { data, loading, error, reload } = useLoad(async () => {
    const [a, b] = monthOfIso(calendar, today).range; const [ta, tb] = lastDaysRange(today, 14);
    const month = await agg(a, b); const trend = await agg(ta, tb);                       // ماه جاری (به نسبت تقویم انتخابی) و ۱۴ روز اخیر
    return { today: sum(month.filter(r => r.day === today)), month: sum(month), trend: toSeries(trend, ta, tb, calendar, lang) };
  }, [calendar, lang, today]);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <Loading />;
  return (<div className="space-y-3"><PageTitle sub={date(today, 'weekday')}>{t('dash.title', { date: date(today) })}</PageTitle>
    <div className="grid grid-cols-2 gap-3"><Stat label={t('dash.salesToday')} value={money(data.today.rev)} /><Stat label={t('dash.costToday')} value={money(data.today.cost)} />
      <Stat label={t('dash.profitToday')} value={money(data.today.rev - data.today.cost)} tone="text-success" /><Stat label={t('dash.countToday')} value={nf(data.today.n)} />
      <Stat label={t('dash.salesMonth')} value={money(data.month.rev)} /><Stat label={t('dash.profitMonth')} value={money(data.month.rev - data.month.cost)} tone="text-success" /></div>
    <div className="card"><div className="text-sm text-muted mb-1">{t('dash.trend')}</div><TrendChart data={data.trend} /></div>
    <button className="btn w-full" onClick={() => go('sales')}>{t('dash.cta')}</button></div>);
}

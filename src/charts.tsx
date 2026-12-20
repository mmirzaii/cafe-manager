import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { money } from './lib/fmt'; import { t } from './i18n'; import { Point } from './lib/series';
const C = (k: string) => `rgb(var(--c-${k}))`;
const axis = { tickLine: false, axisLine: false, fontSize: 11, tick: { fill: C('muted') }, interval: 'preserveStartEnd', minTickGap: 14 } as const;
/** راهنمای نمودار: تاریخ کامل (مثل 1405/09/07) در بالا و مقدارها زیر آن */
const Tip = ({ active, payload }: any) => active && payload?.length ? (
  <div className="bg-surface border border-line rounded-btn shadow-card px-3 py-2 text-xs space-y-1">
    <div className="font-bold">{payload[0].payload.full}</div>
    {payload.map((p: any) => <div key={p.dataKey} className="flex justify-between gap-4"><span style={{ color: p.color }}>● {p.name}</span><b>{money(p.value)}</b></div>)}
  </div>) : null;
const Empty = () => <div className="h-40 flex items-center justify-center text-sm text-muted">{t('chart.empty')}</div>;
const has = (d: Point[]) => d.some(p => p.rev || p.cost);
/** محور افقی همیشه چپ‌به‌راستِ زمان است (قرارداد نمودار)؛ برچسب‌ها «روز/ماه» به تقویم انتخابی‌اند */
export function TrendChart({ data }: { data: Point[] }) {
  if (!has(data)) return <Empty />;
  return (<div style={{ direction: 'ltr' }} className="h-40"><ResponsiveContainer><AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
    <defs><linearGradient id="gTrend" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style={{ stopColor: C('primary'), stopOpacity: 0.35 }} /><stop offset="100%" style={{ stopColor: C('primary'), stopOpacity: 0 }} /></linearGradient></defs>
    <XAxis dataKey="label" {...axis} /><Tooltip content={<Tip />} cursor={{ stroke: C('line') }} />
    <Area type="monotone" dataKey="rev" name={t('chart.sales')} stroke={C('primary')} strokeWidth={2.5} fill="url(#gTrend)" dot={false} activeDot={{ r: 5, strokeWidth: 0 }} />
  </AreaChart></ResponsiveContainer></div>);
}
export function CompareChart({ data }: { data: Point[] }) {
  if (!has(data)) return <Empty />;
  return (<div style={{ direction: 'ltr' }} className="h-52"><ResponsiveContainer><BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }} barGap={2}>
    <CartesianGrid vertical={false} stroke={C('line')} strokeDasharray="4 4" />
    <XAxis dataKey="label" {...axis} /><Tooltip content={<Tip />} cursor={{ fill: C('line'), fillOpacity: 0.4 }} />
    <Legend verticalAlign="top" iconType="circle" iconSize={8} height={28} formatter={(v: string) => <span className="text-xs text-muted">{v}</span>} />
    <Bar dataKey="rev" name={t('chart.sales')} fill={C('primary')} radius={[6, 6, 0, 0]} maxBarSize={14} />
    <Bar dataKey="cost" name={t('chart.cost')} fill={C('secondary')} radius={[6, 6, 0, 0]} maxBarSize={14} />
  </BarChart></ResponsiveContainer></div>);
}

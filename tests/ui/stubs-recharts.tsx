// جایگزین recharts برای تست: برچسب محور افقی (dataKey=label) را به‌صورت متن می‌کشد تا قابل بررسی باشد
import { createElement as h, Children, ReactNode } from 'react';
const Chart = ({ data = [], children, testid }: any) => h('div', { 'data-chart': testid, className: 'text-xs flex gap-1 flex-wrap' }, data.map((d: any, i: number) => h('span', { key: i, 'data-tick': d.label, title: d.full, className: 'border px-1' }, d.label)), null as ReactNode, Children.count(children) ? null : null);
export const ResponsiveContainer = ({ children }: any) => children, AreaChart = (p: any) => Chart({ ...p, testid: 'area' }), BarChart = (p: any) => Chart({ ...p, testid: 'bar' });
const N = () => null; export const Area = N, Bar = N, CartesianGrid = N, Legend = N, Tooltip = N, XAxis = N;

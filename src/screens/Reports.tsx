import { useEffect, useRef, useState } from 'react'; import { q, exportBackup, readBackupFile, restoreTables, counts, BackupFormat } from '../lib/db'; import { toJalali, MONTHS, monthRange, faDate } from '../lib/jalali';
import { fa, faDec, num } from '../lib/fmt'; import { Stat } from '../ui'; import { PRODUCT_SQL } from '../lib/reports'; import { agg } from './Dashboard'; import { CompareChart } from '../charts';
const en = (s: string) => s.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
export default function Reports() {
  const n = new Date(), [cy, cm] = toJalali(n.getFullYear(), n.getMonth() + 1, n.getDate()); const [y, setY] = useState(cy), [m, setM] = useState(cm);
  const [from, setFrom] = useState(''), [to, setTo] = useState(''); const [days, setDays] = useState<any[]>([]); const [prods, setProds] = useState<any[]>([]); const f = useRef<HTMLInputElement>(null);
  const [a, b] = from && to ? [en(from), en(to)] : monthRange(y, m);
  useEffect(() => { (async () => { setDays(await agg(a, b));
    setProds(await q(PRODUCT_SQL, [a, b])); })(); }, [a, b]);
  const t = days.reduce((s, x) => ({ n: s.n + x.n, rev: s.rev + x.rev, cost: s.cost + x.cost, disc: s.disc + x.disc }), { n: 0, rev: 0, cost: 0, disc: 0 }), gp = t.rev - t.cost;
  const restore = async (e: any) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    try {
      const { tables, sourceVersion } = await readBackupFile(file);          // اعتبارسنجی کامل؛ تا اینجا هیچ تغییری در اطلاعات فعلی داده نشده است
      const c = counts(tables);
      if (!confirm(`فایل معتبر است${sourceVersion === 1 ? ' (پشتیبان نسخه ۱٫۰٫۰؛ به قالب جدید تبدیل می‌شود)' : ''}:\n${fa(c.ingredients)} ماده، ${fa(c.extras)} مورد جانبی، ${fa(c.products)} محصول، ${fa(c.orders)} سفارش.\n\nهمه اطلاعات فعلی با این فایل جایگزین می‌شود. ادامه می‌دهید؟`)) return;
      await restoreTables(tables); alert('بازیابی انجام شد'); location.reload();
    } catch (er: any) { alert('بازیابی انجام نشد و اطلاعات فعلی شما دست‌نخورده است.\n' + (er?.message ?? er)); } };
  const backup = (f: BackupFormat) => exportBackup(f).catch(e => alert(e.message));
  return (<div className="space-y-3">
    <div className="flex gap-2"><select className="inp" value={m} onChange={e => { setM(+e.target.value); setFrom(''); }}>{MONTHS.map((x, i) => <option key={i} value={i + 1}>{x}</option>)}</select>
      <input className="inp !w-28" inputMode="numeric" value={y.toLocaleString('fa-IR', { useGrouping: false })} onChange={e => { const v = num(e.target.value); if (v > 1300 && v < 1600) setY(v); setFrom(''); }} /></div>
    <div className="flex gap-2"><input className="inp" placeholder="از ۱۴۰۵/۰۱/۰۱" value={from} onChange={e => setFrom(e.target.value)} /><input className="inp" placeholder="تا ۱۴۰۵/۰۱/۳۱" value={to} onChange={e => setTo(e.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><Stat label="فروش کل (بعد از تخفیف)" value={fa(t.rev)} /><Stat label="هزینه تولید" value={fa(t.cost)} /><Stat label="سود ناخالص (نه سود خالص)" value={fa(gp)} tone="text-success" />
      <Stat label="حاشیه سود ناخالص" value={(t.rev ? faDec((gp / t.rev) * 100) : '۰') + '٪'} /><Stat label="تعداد فروخته‌شده" value={fa(t.n)} /><Stat label="مجموع تخفیف‌ها" value={fa(t.disc)} /></div>
    <div className="card"><div className="text-sm text-muted mb-1">فروش و هزینه تولید به تفکیک روز</div><CompareChart data={days.map(d => ({ d: faDate(d.date.slice(8)), rev: d.rev, cost: d.cost }))} /></div>
    <div className="card"><b>پرفروش‌ترین‌ها</b>{[...prods].sort((x, y) => y.n - x.n).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1"><span>{p.name}</span><span>{fa(p.n)} عدد</span></div>)}</div>
    <div className="card"><b>پرسودترین‌ها (ناخالص)</b>{[...prods].sort((x, y) => y.profit - x.profit).slice(0, 5).map(p => <div key={p.name} className="flex justify-between text-sm py-1"><span>{p.name}</span><span>{fa(p.profit)}</span></div>)}</div>
    <div className="card space-y-2"><b>پشتیبان‌گیری</b>
      <div className="flex gap-2"><button className="btn flex-1" onClick={() => backup('json')}>خروجی JSON</button><button className="btn flex-1" onClick={() => backup('xlsx')}>خروجی Excel</button></div>
      <button className="btn2 w-full" onClick={() => f.current?.click()}>بازیابی از فایل (JSON یا Excel)</button><input ref={f} type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={restore} />
      <div className="text-xs text-muted">پشتیبان‌های نسخه ۱٫۰٫۰ هم قابل بازیابی‌اند. قبل از بازیابی، یک نسخه‌ی ایمن از اطلاعات فعلی در حافظه‌ی برنامه ذخیره می‌شود.</div></div></div>);
}

import { useEffect, useRef, useState } from 'react'; import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Modal } from './ui'; import { useSettings } from './settings'; import { t } from './i18n';
import { isoFromCal, monthLength, weekdayOf, weekStart, ymdIn, shiftMonth, todayIso, monthTitle, localizeDigits } from './lib/dates';
import { MONTH_NAMES, WEEKDAYS_SHORT } from './i18n/names';
interface Props { value: string; onChange: (iso: string) => void; min?: string; max?: string; label: string; }
/** انتخاب‌گر تاریخ هم‌سبک برنامه که با تقویم انتخابی (جلالی/میلادی) کار می‌کند و تقویم پیش‌فرض اندروید را باز نمی‌کند. مقدار همیشه روز ISO میلادی است */
export function DatePicker({ value, onChange, min, max, label }: Props) {
  const { date } = useSettings(); const [open, setOpen] = useState(false);
  return (<>
    <button type="button" className="inp flex items-center justify-between gap-2 text-start min-h-[var(--touch)]" aria-haspopup="dialog" aria-label={`${label}: ${date(value)}`} onClick={() => setOpen(true)}>
      <span className="truncate">{date(value)}</span><CalendarDays size={18} className="text-muted shrink-0" /></button>
    {open && <Sheet title={label} value={value} min={min} max={max} onClose={() => setOpen(false)} onPick={iso => { setOpen(false); onChange(iso); }} />}
  </>);
}
function Sheet({ title, value, min, max, onClose, onPick }: { title: string; value: string; min?: string; max?: string; onClose: () => void; onPick: (iso: string) => void }) {
  const { calendar: cal, lang, dir } = useSettings(); const sel = ymdIn(cal, value); const today = todayIso(); const cy = ymdIn(cal, today).y;
  const [view, setView] = useState<'days' | 'months' | 'years'>('days'); const [ym, setYm] = useState({ y: sel.y, m: sel.m });
  const ws = weekStart(cal, lang); const first = isoFromCal(cal, { y: ym.y, m: ym.m, d: 1 })!; const lead = (weekdayOf(first) - ws + 7) % 7; const len = monthLength(cal, ym.y, ym.m);
  const Prev = dir === 'rtl' ? ChevronRight : ChevronLeft, Next = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const years = Array.from({ length: 75 }, (_, i) => cy - 64 + i); const yRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (view === 'years') yRef.current?.scrollIntoView({ block: 'center' }); }, [view]);
  const out = (iso: string) => (min && iso < min) || (max && iso > max);
  return (<Modal title={title} onClose={onClose}>
    <div className="flex items-center justify-between gap-2">
      <button className="icon-btn" aria-label={t('date.prevMonth')} onClick={() => setYm(shiftMonth(ym.y, ym.m, -1))}><Prev size={22} /></button>
      <button className="px-3 min-h-[var(--touch)] rounded-btn font-bold hover:bg-line/50" aria-label={t('date.pickMonthYear')} onClick={() => setView(view === 'days' ? 'months' : 'days')}>{monthTitle(cal, lang, ym.y, ym.m)}</button>
      <button className="icon-btn" aria-label={t('date.nextMonth')} onClick={() => setYm(shiftMonth(ym.y, ym.m, 1))}><Next size={22} /></button></div>
    {view === 'days' && (<div role="grid" className="grid grid-cols-7 gap-y-1 text-center">
      {Array.from({ length: 7 }, (_, i) => <div key={i} className="text-xs text-muted py-1">{WEEKDAYS_SHORT[lang][(ws + i) % 7]}</div>)}
      {Array.from({ length: lead }, (_, i) => <div key={'b' + i} />)}
      {Array.from({ length: len }, (_, i) => { const d = i + 1, iso = isoFromCal(cal, { y: ym.y, m: ym.m, d })!; const isSel = iso === value, isToday = iso === today;
        return <button key={d} disabled={!!out(iso)} aria-pressed={isSel} aria-label={iso} onClick={() => onPick(iso)}
          className={`h-11 rounded-full text-sm ${isSel ? 'bg-primary text-white font-bold' : isToday ? 'border border-accent text-accent font-bold' : 'hover:bg-line/50'} disabled:opacity-30`}>{localizeDigits(String(d), lang)}</button>; })}</div>)}
    {view === 'months' && (<div className="space-y-3"><div className="grid grid-cols-3 gap-2">{MONTH_NAMES[cal][lang].map((n, i) =>
      <button key={i} className={`min-h-[var(--touch)] rounded-btn text-sm ${ym.m === i + 1 ? 'bg-primary text-white font-bold' : 'bg-surface border border-line'}`} onClick={() => { setYm({ y: ym.y, m: i + 1 }); setView('days'); }}>{n}</button>)}</div>
      <button className="btn2 w-full" onClick={() => setView('years')}>{localizeDigits(String(ym.y), lang)} ▾</button></div>)}
    {view === 'years' && (<div className="grid grid-cols-4 gap-2 max-h-64 overflow-auto">{years.map(y => <button key={y} ref={y === ym.y ? yRef : undefined} className={`min-h-[var(--touch)] rounded-btn text-sm ${ym.y === y ? 'bg-primary text-white font-bold' : 'bg-surface border border-line'}`} onClick={() => { setYm({ y, m: ym.m }); setView('months'); }}>{localizeDigits(String(y), lang)}</button>)}</div>)}
    <div className="flex gap-2"><button className="btn2 flex-1" onClick={() => { const iso = today; if (!out(iso)) onPick(iso); }} disabled={!!out(today)}>{t('common.today')}</button><button className="btn2 flex-1" onClick={onClose}>{t('common.cancel')}</button></div>
  </Modal>);
}

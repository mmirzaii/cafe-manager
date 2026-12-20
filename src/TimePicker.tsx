import { useState } from 'react'; import { Clock, Minus, Plus } from 'lucide-react';
import { Modal } from './ui'; import { useSettings } from './settings'; import { t } from './i18n'; import { localizeDigits } from './lib/dates';
import { HM, HOURS, MINUTE_QUICK, formatHm, parseHm, setHour, setMinute, stepMinute } from './lib/time';
interface Props { value: string; onChange: (hm: string) => void; label: string; }
/** انتخاب‌گر ساعت هم‌سبک DatePicker (همان Modal، رنگ‌ها، گوشه‌ها، سلول‌های گرد و دکمه‌ها). کاملاً داخل برنامه است؛ هیچ انتخاب‌گر بومی اندروید باز نمی‌شود.
 *  ساعت ۲۴ساعته (مثل قالب نمایش ساعت در کل برنامه). مقدار همیشه رشته‌ی «HH:mm» است. */
export function TimePicker({ value, onChange, label }: Props) {
  const { lang } = useSettings(); const [open, setOpen] = useState(false);
  return (<>
    <button type="button" className="inp flex items-center justify-between gap-2 text-start min-h-[var(--touch)]" aria-haspopup="dialog" aria-label={`${label}: ${value}`} data-testid="time-trigger" onClick={() => setOpen(true)}>
      <span dir="ltr">{localizeDigits(value, lang)}</span><Clock size={18} className="text-muted shrink-0" /></button>
    {open && <Sheet title={label} value={value} onClose={() => setOpen(false)} onConfirm={hm => { setOpen(false); onChange(hm); }} />}
  </>);
}
function Sheet({ title, value, onClose, onConfirm }: { title: string; value: string; onClose: () => void; onConfirm: (hm: string) => void }) {
  const { lang } = useSettings(); const [draft, setDraft] = useState<HM>(parseHm(value) ?? { h: 12, m: 0 });   // تغییرها تا «تأیید» فقط پیش‌نویس‌اند؛ بستن/انصراف آن را دور می‌اندازد
  const [view, setView] = useState<'hour' | 'minute'>('hour'); const num = (n: number) => localizeDigits(String(n).padStart(2, '0'), lang);
  const seg = (active: boolean) => `px-4 min-h-[56px] rounded-btn text-3xl font-bold ${active ? 'bg-primary text-white' : 'bg-line/60 text-ink'}`;
  return (<Modal title={title} onClose={onClose}>
    <div className="flex items-center justify-center gap-2" dir="ltr">
      <button className={seg(view === 'hour')} aria-pressed={view === 'hour'} aria-label={t('time.hour')} data-testid="time-hour" onClick={() => setView('hour')}>{num(draft.h)}</button>
      <span className="text-3xl font-bold text-muted">:</span>
      <button className={seg(view === 'minute')} aria-pressed={view === 'minute'} aria-label={t('time.minute')} data-testid="time-minute" onClick={() => setView('minute')}>{num(draft.m)}</button></div>
    <p className="text-center text-xs text-muted">{t(view === 'hour' ? 'time.hour' : 'time.minute')}</p>
    {view === 'hour' && (<div role="grid" className="grid grid-cols-6 gap-y-1 text-center">{HOURS.map(h =>
      <button key={h} aria-pressed={draft.h === h} aria-label={`${t('time.hour')} ${String(h).padStart(2, '0')}`} data-hour={h}
        className={`h-11 rounded-full text-sm ${draft.h === h ? 'bg-primary text-white font-bold' : 'hover:bg-line/50'}`}
        onClick={() => { setDraft(d => setHour(d, h)); setView('minute'); }}>{num(h)}</button>)}</div>)}
    {view === 'minute' && (<div className="space-y-3">
      <div role="grid" className="grid grid-cols-6 gap-y-1 text-center">{MINUTE_QUICK.map(m =>
        <button key={m} aria-pressed={draft.m === m} aria-label={`${t('time.minute')} ${String(m).padStart(2, '0')}`} data-minute={m}
          className={`h-11 rounded-full text-sm ${draft.m === m ? 'bg-primary text-white font-bold' : 'hover:bg-line/50'}`} onClick={() => setDraft(d => setMinute(d, m))}>{num(m)}</button>)}</div>
      <div className="flex items-center justify-center gap-3">
        <button className="btn2 !px-3" aria-label={t('time.minus')} data-testid="time-minus" onClick={() => setDraft(d => stepMinute(d, -1))}><Minus size={18} /></button>
        <span className="min-w-12 text-center font-bold" dir="ltr">{num(draft.m)}</span>
        <button className="btn2 !px-3" aria-label={t('time.plus')} data-testid="time-plus" onClick={() => setDraft(d => stepMinute(d, 1))}><Plus size={18} /></button></div></div>)}
    <div className="flex gap-2"><button className="btn2 flex-1" onClick={onClose}>{t('common.cancel')}</button><button className="btn flex-1" data-testid="time-confirm" onClick={() => onConfirm(formatHm(draft))}>{t('common.confirm')}</button></div>
  </Modal>);
}

import { useState } from 'react'; import { Check, ChevronDown } from 'lucide-react';
import { Modal } from './ui'; import { t, unitLabel } from './i18n'; import type { U } from './lib/units';
const SHORT: Partial<Record<U, string>> = { kg: 'kg', g: 'g', lb: 'lb', oz: 'oz', L: 'L', ml: 'ml' };
interface Props { value: U; options: readonly U[]; onChange: (u: U) => void; label: string; className?: string; }
/** انتخاب‌گر واحد اندازه‌گیری هم‌سبک DatePicker/TimePicker (همان Modal و ردیف‌های انتخاب مثل فهرست ارزها) به‌جای عنصر select بومی اندروید.
 *  مقدار همان شناسه‌ی ذخیره‌شده است ('kg'، 'g'، 'lb'…)؛ فقط رابط عوض شده. انتخاب = اعمال و بستن؛ انصراف/Esc/بیرون = بدون تغییر. */
export function UnitPicker({ value, options, onChange, label, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  return (<>
    <button type="button" className={`inp flex items-center justify-between gap-1 text-start ${className}`} aria-haspopup="dialog" aria-label={`${label}: ${unitLabel(value)}`} data-testid="unit-trigger" data-unit={value} onClick={() => setOpen(true)}>
      <span className="truncate">{unitLabel(value)}</span><ChevronDown size={16} className="text-muted shrink-0" aria-hidden="true" /></button>
    {open && <Modal title={label} onClose={() => setOpen(false)}>
      <div role="radiogroup" aria-label={label} className="space-y-2">
        {options.map(u => { const sel = u === value; return (
          <button key={u} role="radio" aria-checked={sel} data-unit-option={u} onClick={() => { setOpen(false); onChange(u); }}
            className={`w-full flex items-center gap-3 rounded-btn border px-3 py-2 min-h-[var(--touch)] text-start ${sel ? 'border-primary bg-primary/5' : 'border-line bg-surface'}`}>
            <span className="flex-1 font-medium">{unitLabel(u)}</span>{SHORT[u] && <span className="text-xs text-muted" dir="ltr">{SHORT[u]}</span>}
            {sel && <Check size={20} className="text-primary shrink-0" aria-hidden="true" />}</button>); })}</div>
      <button className="btn2 w-full" onClick={() => setOpen(false)}>{t('common.cancel')}</button></Modal>}
  </>);
}

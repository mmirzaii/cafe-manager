import { InputHTMLAttributes, ReactNode, useLayoutEffect, useRef } from 'react'; import { X } from 'lucide-react';
import { formatValue, handleEdit } from './lib/numinput';
export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={onClose}>
    <div className="bg-bg w-full max-h-[90vh] overflow-auto rounded-t-3xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-center"><b className="text-lg">{title}</b><button onClick={onClose}><X /></button></div>{children}
    </div></div>);
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block"><span className="text-sm text-muted">{label}</span>{children}{hint && <span className="block text-xs text-muted mt-1">{hint}</span>}</label>);
export const Stat = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <div className="card"><div className="text-xs text-muted">{label}</div><div className={`text-lg font-bold mt-1 ${tone ?? ''}`}>{value}</div></div>);
/** کلید دوحالته (مثلاً مواد اولیه | موارد جانبی) */
export const Seg = ({ value, onChange, items }: { value: string; onChange: (v: string) => void; items: [string, string][] }) => (
  <div className="flex gap-1 p-1 rounded-btn bg-line/60">{items.map(([k, l]) => (
    <button key={k} onClick={() => onChange(k)} className={`flex-1 py-2 rounded-btn text-sm ${value === k ? 'bg-surface font-bold shadow-card' : 'text-muted'}`}>{l}</button>))}</div>);

/** ورودی عددی با جداکننده سه‌رقمی هنگام تایپ. مقدار (value/onChange) رشته‌ی فرمت‌شده است؛ برای ذخیره حتماً با num() به عدد واقعی تبدیل شود.
 *  ارقام فارسی/عربی پذیرفته می‌شوند؛ مکان‌نما هنگام تایپ، ویرایش وسط عدد و پاک‌کردن حفظ می‌شود. */
type NProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & { value: string | number; onChange: (v: string) => void; decimal?: boolean };
export function NumericInput({ value, onChange, decimal = false, className = 'inp', ...rest }: NProps) {
  const ref = useRef<HTMLInputElement>(null); const caret = useRef<number | null>(null);
  const shown = formatValue(value, decimal);
  useLayoutEffect(() => { const el = ref.current; if (caret.current !== null && el && document.activeElement === el) { el.setSelectionRange(caret.current, caret.current); } caret.current = null; });
  return <input {...rest} ref={ref} className={className} dir="ltr" style={{ textAlign: String(className).includes('text-center') ? 'center' : 'right' }} inputMode={decimal ? 'decimal' : 'numeric'} value={shown}
    onChange={e => { const r = handleEdit(shown, e.target.value, e.target.selectionStart ?? e.target.value.length, decimal); caret.current = r.caret; onChange(r.text); }} />;
}

import { InputHTMLAttributes, ReactNode, useEffect, useLayoutEffect, useRef } from 'react'; import { X, AlertTriangle, Inbox } from 'lucide-react';
import { formatValue, handleEdit } from './lib/numinput'; import { t } from './i18n';

/** پنجره‌ی پایین‌صفحه (bottom sheet). با Esc و کلیک روی پس‌زمینه بسته می‌شود */
const modalStack: object[] = [];   // پنجره‌های باز؛ کلید Esc فقط بالاترین (آخرین بازشده) را می‌بندد
export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  useEffect(() => { const me = {}; modalStack.push(me); const h = (e: KeyboardEvent) => e.key === 'Escape' && modalStack[modalStack.length - 1] === me && onClose(); window.addEventListener('keydown', h); return () => { window.removeEventListener('keydown', h); modalStack.splice(modalStack.indexOf(me), 1); }; }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="bg-bg w-full max-w-xl max-h-[90vh] overflow-auto rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center gap-3"><h2 className="text-lg font-bold">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}><X size={22} /></button></div>{children}
      </div></div>);
};
export const Field = ({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) => (
  <label className="block space-y-1"><span className="text-sm font-medium text-muted">{label}</span>{children}
    {error ? <span className="block text-xs text-error">{error}</span> : hint && <span className="block text-xs text-muted">{hint}</span>}</label>);
export const Stat = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <div className="card"><div className="text-xs text-muted">{label}</div><div className={`text-lg font-bold mt-1 ${tone ?? ''}`}>{value}</div></div>);
/** کلید چندحالته (مثلاً مواد اولیه | موارد جانبی) */
export const Seg = ({ value, onChange, items, label }: { value: string; onChange: (v: string) => void; items: [string, string][]; label?: string }) => (
  <div role="tablist" aria-label={label} className="flex gap-1 p-1 rounded-btn bg-line/60">{items.map(([k, l]) => (
    <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`flex-1 min-h-[var(--touch)] rounded-btn text-sm ${value === k ? 'bg-surface font-bold shadow-card' : 'text-muted'}`}>{l}</button>))}</div>);
export const PageTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (<div><h1 className="text-xl font-bold">{children}</h1>{sub && <div className="text-sm text-muted">{sub}</div>}</div>);
export const EmptyState = ({ text, hint }: { text: string; hint?: string }) => (
  <div className="text-center text-muted py-10 space-y-2"><Inbox className="mx-auto opacity-60" size={36} /><p>{text}</p>{hint && <p className="text-xs">{hint}</p>}</div>);
export const Loading = () => (<div role="status" className="py-10 text-center text-muted animate-pulse">{t('common.loading')}</div>);
export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="card text-center space-y-2"><AlertTriangle className="mx-auto text-error" /><p className="text-sm text-error">{message}</p>{onRetry && <button className="btn2" onClick={onRetry}>{t('common.retry')}</button>}</div>);

/** ورودی عددی با جداکننده سه‌رقمی هنگام تایپ. مقدار (value/onChange) رشته‌ی فرمت‌شده است؛ برای ذخیره حتماً با num() به عدد واقعی تبدیل شود.
 *  ارقام فارسی/عربی پذیرفته می‌شوند؛ مکان‌نما هنگام تایپ، ویرایش وسط عدد و پاک‌کردن حفظ می‌شود. */
type NProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & { value: string | number; onChange: (v: string) => void; decimal?: boolean; maxDecimals?: number };
export function NumericInput({ value, onChange, decimal = false, maxDecimals, className = 'inp', ...rest }: NProps) {
  const ref = useRef<HTMLInputElement>(null); const caret = useRef<number | null>(null);
  const shown = formatValue(value, decimal, maxDecimals);
  useLayoutEffect(() => { const el = ref.current; if (caret.current !== null && el && document.activeElement === el) { el.setSelectionRange(caret.current, caret.current); } caret.current = null; });
  return <input {...rest} ref={ref} className={className} dir="ltr" style={{ textAlign: String(className).includes('text-center') ? 'center' : 'end' }} inputMode={decimal && maxDecimals !== 0 ? 'decimal' : 'numeric'} value={shown}
    onChange={e => { const r = handleEdit(shown, e.target.value, e.target.selectionStart ?? e.target.value.length, decimal, maxDecimals); caret.current = r.caret; onChange(r.text); }} />;
}

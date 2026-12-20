import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'; import { CheckCircle2, AlertCircle } from 'lucide-react'; import { t } from './i18n'; import { TOAST_MS, ToastState, nextToast, Tone } from './lib/toast';
interface Pending { kind: 'confirm' | 'alert'; message: string; danger?: boolean; resolve: (v: boolean) => void; }
interface DialogApi { confirm: (message: string, o?: { danger?: boolean }) => Promise<boolean>; alert: (message: string) => Promise<void>; toast: (message: string, tone?: Tone) => void; }
const Ctx = createContext<DialogApi>(null as any);
export const useDialogs = () => useContext(Ctx);
/** پنجره‌های تأیید/هشدار و اعلان‌های کوتاه هم‌سبک برنامه و هم‌زبان با تنظیمات (جایگزین alert/confirm سیستم) */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [dlg, setDlg] = useState<Pending | null>(null); const [toastState, setToast] = useState<ToastState | null>(null); const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);   // پاک‌سازی: بعد از خروج هیچ زمان‌سنج یا setState معلقی نمی‌ماند
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };
  // api پایدار است (identity ثابت) تا نمایش/حذف اعلان، صفحه‌های سنگینی مثل فروش را دوباره رندر نکند
  const api = useMemo<DialogApi>(() => ({
    confirm: (message, o) => new Promise<boolean>(resolve => setDlg({ kind: 'confirm', message, danger: o?.danger, resolve })),
    alert: message => new Promise<void>(resolve => setDlg({ kind: 'alert', message, resolve: () => resolve() })),
    toast: (message, tone = 'success') => { clearTimeout(timer.current); setToast(prev => nextToast(prev, message, tone)); timer.current = setTimeout(() => setToast(null), TOAST_MS[tone]); },   // اعلان قبلی جایگزین می‌شود و زمان‌سنج از نو شروع می‌شود
  }), []);
  return (<Ctx.Provider value={api}>{children}
    {dlg && (<div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-6" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" className="bg-surface rounded-card shadow-card p-5 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
        <p className="whitespace-pre-line leading-relaxed">{dlg.message}</p>
        <div className="flex gap-2 justify-end">
          {dlg.kind === 'confirm' && <button className="btn2 flex-1" onClick={() => close(false)}>{t('common.cancel')}</button>}
          <button className={`btn flex-1 ${dlg.danger ? '!bg-error' : ''}`} autoFocus onClick={() => close(true)}>{dlg.kind === 'confirm' ? t('common.confirm') : t('common.ok')}</button>
        </div></div></div>)}
    {/* اعلان: بالای صفحه (زیر هدر)، هیچ دکمه/ورودی/ناوبری را نمی‌پوشاند و لمس را مسدود نمی‌کند (pointer-events-none)، خودکار محو می‌شود */}
    {toastState && (<div role={toastState.tone === 'error' ? 'alert' : 'status'} aria-live={toastState.tone === 'error' ? 'assertive' : 'polite'} data-testid="toast" data-tone={toastState.tone}
      className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4 top-[calc(env(safe-area-inset-top)+3.5rem)]">
      <div key={toastState.id} className={`pointer-events-none flex items-center gap-2 rounded-btn px-4 py-2.5 text-white shadow-card max-w-sm ${toastState.tone === 'error' ? 'bg-error' : 'bg-success'}`}>
        {toastState.tone === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}<span className="text-sm">{toastState.message}</span></div></div>)}
  </Ctx.Provider>);
}

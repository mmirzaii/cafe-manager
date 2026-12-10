import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react'; import { CheckCircle2, AlertCircle } from 'lucide-react'; import { t } from './i18n';
type Tone = 'success' | 'error';
interface Pending { kind: 'confirm' | 'alert'; message: string; danger?: boolean; resolve: (v: boolean) => void; }
interface DialogApi { confirm: (message: string, o?: { danger?: boolean }) => Promise<boolean>; alert: (message: string) => Promise<void>; toast: (message: string, tone?: Tone) => void; }
const Ctx = createContext<DialogApi>(null as any);
export const useDialogs = () => useContext(Ctx);
/** پنجره‌های تأیید/هشدار و اعلان‌های کوتاه هم‌سبک برنامه و هم‌زبان با تنظیمات (جایگزین alert/confirm سیستم) */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [dlg, setDlg] = useState<Pending | null>(null); const [toastMsg, setToast] = useState<{ m: string; tone: Tone } | null>(null); const timer = useRef<any>();
  const ask = useCallback((kind: Pending['kind'], message: string, danger?: boolean) => new Promise<boolean>(resolve => setDlg({ kind, message, danger, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };
  const api: DialogApi = {
    confirm: (m, o) => ask('confirm', m, o?.danger), alert: async m => { await ask('alert', m); },
    toast: (m, tone = 'success') => { clearTimeout(timer.current); setToast({ m, tone }); timer.current = setTimeout(() => setToast(null), 3200); },
  };
  return (<Ctx.Provider value={api}>{children}
    {dlg && (<div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-6" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" className="bg-surface rounded-card shadow-card p-5 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
        <p className="whitespace-pre-line leading-relaxed">{dlg.message}</p>
        <div className="flex gap-2 justify-end">
          {dlg.kind === 'confirm' && <button className="btn2 flex-1" onClick={() => close(false)}>{t('common.cancel')}</button>}
          <button className={`btn flex-1 ${dlg.danger ? '!bg-error' : ''}`} autoFocus onClick={() => close(true)}>{dlg.kind === 'confirm' ? t('common.confirm') : t('common.ok')}</button>
        </div></div></div>)}
    {toastMsg && (<div role="status" className={`fixed z-[70] inset-x-4 bottom-24 mx-auto max-w-sm flex items-center gap-2 rounded-btn px-4 py-3 text-white shadow-card ${toastMsg.tone === 'error' ? 'bg-error' : 'bg-success'}`}>
      {toastMsg.tone === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}<span className="text-sm">{toastMsg.m}</span></div>)}
  </Ctx.Provider>);
}

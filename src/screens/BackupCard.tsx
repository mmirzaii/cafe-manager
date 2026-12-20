import { useRef } from 'react'; import { Download, Upload } from 'lucide-react';
import { exportBackup, readBackupFile, restoreTables, counts, BackupFormat } from '../lib/db'; import { nf } from '../lib/fmt'; import { t, errText } from '../i18n';
import { useDialogs } from '../dialogs'; import { useSettings } from '../settings';
/** پشتیبان‌گیری و بازیابی (JSON و Excel). فایل اول کامل اعتبارسنجی می‌شود؛ فقط بعد از تأیید کاربر و به‌صورت اتمیک جایگزین می‌شود */
export default function BackupCard() {
  const f = useRef<HTMLInputElement>(null); const { alert, confirm, toast } = useDialogs(); const { lang } = useSettings();
  const backup = (fmt: BackupFormat) => exportBackup(fmt, lang).catch(e => toast(errText(e), 'error'));
  const restore = async (e: any) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    try {
      const { tables, sourceVersion, settings, legacyCurrency } = await readBackupFile(file);      // اعتبارسنجی کامل؛ تا اینجا هیچ تغییری در اطلاعات فعلی داده نشده است
      const c = counts(tables);
      const note = (sourceVersion < 3 ? t('backup.oldFormat', { v: sourceVersion === 1 ? '1.0.0' : '1.1.0' }) : '') + (legacyCurrency ? t('backup.legacyCurrency') : '');
      const ok = await confirm(t('backup.confirm', { note, ingredients: nf(c.ingredients), extras: nf(c.extras), products: nf(c.products), orders: nf(c.orders) }), { danger: true });
      if (!ok) return;
      await restoreTables(tables, settings); toast(t('backup.done')); setTimeout(() => location.reload(), 900);   // اطلاع غیرمسدودکننده؛ بارگذاری مجدد برای اعمال تنظیمات
    } catch (er) { await alert(t('backup.failed', { reason: errText(er) })); }
  };
  return (<div className="card space-y-3"><h2 className="font-bold">{t('backup.title')}</h2>
    <div className="flex gap-2"><button className="btn flex-1" onClick={() => backup('json')}><Download size={18} />{t('backup.exportJson')}</button><button className="btn flex-1" onClick={() => backup('xlsx')}><Download size={18} />{t('backup.exportExcel')}</button></div>
    <button className="btn2 w-full" onClick={() => f.current?.click()}><Upload size={18} />{t('backup.restore')}</button>
    <input ref={f} type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={restore} data-testid="restore-input" />
    <p className="text-xs text-muted">{t('backup.note')}</p></div>);
}

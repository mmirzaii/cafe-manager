import type { ReactNode } from 'react'; import { Check } from 'lucide-react'; import { Seg, PageTitle } from '../ui'; import { useSettings } from '../settings'; import { t, TKey } from '../i18n'; import { APP_VERSION } from '../lib/version'; import { Calendar, Lang } from '../lib/dates';
import { CURRENCIES, symbolOf } from '../lib/currency';
const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (<section className="card space-y-3"><div><h2 className="font-bold">{title}</h2>{hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}</div>{children}</section>);
/** تنظیمات: زبان، تقویم، واحد پول، درباره‌ی برنامه */
export default function Settings() {
  const { lang, calendar, currency, setLanguage, setCalendar, setCurrencyCode } = useSettings();
  return (<div className="space-y-3"><PageTitle>{t('settings.title')}</PageTitle>
    <Section title={t('settings.language')} hint={t('settings.languageHint')}>
      <Seg label={t('settings.language')} value={lang} onChange={v => setLanguage(v as Lang)} items={[['fa', t('lang.fa')], ['en', t('lang.en')]]} /></Section>
    <Section title={t('settings.calendar')} hint={t('settings.calendarHint')}>
      <Seg label={t('settings.calendar')} value={calendar} onChange={v => setCalendar(v as Calendar)} items={[['jalali', t('calendar.jalali')], ['gregorian', t('calendar.gregorian')]]} /></Section>
    <Section title={t('settings.currency')} hint={t('settings.currencyHint')}>
      <div role="radiogroup" aria-label={t('settings.currency')} className="space-y-2">
        {CURRENCIES.map(c => { const sel = c.code === currency; return (
          <button key={c.code} role="radio" aria-checked={sel} data-currency={c.code} onClick={() => setCurrencyCode(c.code)}
            className={`w-full flex items-center gap-3 rounded-btn border px-3 py-2 min-h-[var(--touch)] text-start ${sel ? 'border-primary bg-primary/5' : 'border-line bg-surface'}`}>
            <span className={`shrink-0 min-w-10 h-10 px-2 rounded-full grid place-items-center text-sm font-bold ${sel ? 'bg-primary text-white' : 'bg-line/60 text-ink'}`}>{symbolOf(c.code, lang)}</span>
            <span className="flex-1"><span className="block font-medium">{t(`currency.${c.code}` as TKey)}</span><span className="block text-xs text-muted" dir="ltr">{c.code}</span></span>
            {sel && <Check size={20} className="text-primary shrink-0" aria-hidden="true" />}</button>); })}</div></Section>
    <Section title={t('settings.about')}><div className="text-sm flex justify-between"><span>{t('app.name')}</span><b dir="ltr">{APP_VERSION}</b></div></Section></div>);
}

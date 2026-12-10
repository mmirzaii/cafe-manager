import type { ReactNode } from 'react'; import { Seg, PageTitle } from '../ui'; import { useSettings } from '../settings'; import { t } from '../i18n'; import { todayIso } from '../lib/dates';
import { theme } from '../theme/theme'; import { APP_VERSION, SCHEMA_VERSION } from '../lib/version'; import { Calendar, Lang } from '../lib/dates';
const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (<section className="card space-y-3"><div><h2 className="font-bold">{title}</h2>{hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}</div>{children}</section>);
export default function Settings() {
  const { lang, calendar, setLanguage, setCalendar, date } = useSettings(); const today = todayIso();
  return (<div className="space-y-3"><PageTitle>{t('settings.title')}</PageTitle>
    <Section title={t('settings.language')} hint={t('settings.languageHint')}>
      <Seg label={t('settings.language')} value={lang} onChange={v => setLanguage(v as Lang)} items={[['fa', t('lang.fa')], ['en', t('lang.en')]]} /></Section>
    <Section title={t('settings.calendar')} hint={t('settings.calendarHint')}>
      <Seg label={t('settings.calendar')} value={calendar} onChange={v => setCalendar(v as Calendar)} items={[['jalali', t('calendar.jalali')], ['gregorian', t('calendar.gregorian')]]} />
      <div className="text-sm rounded-btn bg-bg border border-line px-3 py-2">{t('settings.todayIs', { weekday: date(today, 'weekday'), date: date(today), long: date(today, 'long') })}</div></Section>
    <Section title={t('settings.appearance')} hint={t('settings.appearanceHint')}>
      <div className="space-y-2">{(['fa', 'en'] as Lang[]).map(l => (<div key={l} className={`rounded-btn border px-3 py-2 ${l === lang ? 'border-primary' : 'border-line'}`}>
        <div className="text-xs text-muted">{t(l === 'fa' ? 'settings.fontFa' : 'settings.fontEn')}</div>
        <div style={{ fontFamily: theme.typography[l].family, fontSize: theme.typography[l].size, direction: l === 'fa' ? 'rtl' : 'ltr' }}>{t(l === 'fa' ? 'settings.sampleFa' : 'settings.sampleEn')}</div></div>))}</div></Section>
    <Section title={t('settings.storage')}><p className="text-sm text-muted">{t('settings.storageHint')}</p></Section>
    <Section title={t('settings.about')}><div className="text-sm flex justify-between"><span>{t('settings.version')}</span><b dir="ltr">{APP_VERSION}</b></div>
      <div className="text-sm flex justify-between"><span>{t('settings.schema')}</span><b dir="ltr">{SCHEMA_VERSION}</b></div></Section></div>);
}

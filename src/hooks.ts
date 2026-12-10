import { useCallback, useEffect, useRef, useState } from 'react'; import { errText } from './i18n';
/** بارگذاری ناهمگام با وضعیت‌های «در حال بارگذاری» و «خطا» + بارگذاری مجدد. از نتیجه‌ی درخواست‌های قدیمی (race) صرف‌نظر می‌شود */
export function useLoad<T>(fn: () => Promise<T>, deps: any[]) {
  const [data, setData] = useState<T | undefined>(undefined); const [loading, setLoading] = useState(true); const [error, setError] = useState<string>('');
  const seq = useRef(0); const alive = useRef(true); useEffect(() => () => { alive.current = false; }, []);
  const reload = useCallback(async () => {
    const id = ++seq.current; setLoading(true);
    try { const v = await fn(); if (alive.current && id === seq.current) { setData(v); setError(''); } }
    catch (e) { if (alive.current && id === seq.current) setError(errText(e)); }
    finally { if (alive.current && id === seq.current) setLoading(false); }
  }, deps);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}

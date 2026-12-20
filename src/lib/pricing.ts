// منطق خالص قیمت‌گذاری: تاریخچه قیمت، هزینه محصول در یک لحظه، جمع سفارش (بدون وابستگی به دیتابیس/React)
import { Spec, U, lineCost, unitRate } from './units'; import { fail } from './errors'; import { roundTo, INTERNAL_DP } from './precision';

export interface Hist extends Spec { effective_at: number; id?: number; }

/** مشخصات معتبر در لحظه ts: آخرین رکورد با effective_at ≤ ts (در تساوی، رکورد جدیدتر)؛ اگر ts قبل از همه بود، قدیمی‌ترین رکورد */
export function priceAt<T extends { effective_at: number; id?: number }>(hist: T[], ts: number): T | undefined {
  let best: T | undefined, first: T | undefined;
  for (const h of hist) {
    if (!first || h.effective_at < first.effective_at || (h.effective_at === first.effective_at && (h.id ?? 0) < (first.id ?? 0))) first = h;
    if (h.effective_at <= ts && (!best || h.effective_at > best.effective_at || (h.effective_at === best.effective_at && (h.id ?? 0) > (best.id ?? 0)))) best = h;
  }
  return best ?? first;
}
/** زمان شروع اعتبار رکورد جدید: «اکنون»، ولی همیشه بعد از آخرین رکورد (چند تغییر در یک لحظه هم ترتیب درست دارند) */
export const nextEffectiveAt = (hist: { effective_at: number }[], now: number) => hist.reduce((m, h) => Math.max(m, h.effective_at + 1), now);
export const sameSpec = (a: Spec, b: Spec) => a.price === b.price && a.qty === b.qty && a.unit === b.unit && (a.pack_size ?? null) === (b.pack_size ?? null);

export type HistMap = Map<string, Hist[]>;
export const hkey = (type: 'ingredient' | 'extra', id: number) => `${type}:${id}`;
export const groupHistory = (rows: any[]): HistMap => {
  const m: HistMap = new Map();
  for (const r of rows) { const k = hkey(r.item_type, r.item_id); (m.get(k) ?? m.set(k, []).get(k)!).push({ ...r, pack_size: r.pack_size ?? null }); }
  return m;
};

export interface RecipeLine { ingredient_id: number; qty: number; unit: U; }
/** هزینه‌ی یک واحد محصول در لحظه ts. اگر ماده‌ای قابل محاسبه نباشد، آن ماده در `missing` می‌آید (هزینه حدسی ساخته نمی‌شود) */
export function productCostAt(recipe: RecipeLine[], hist: HistMap, ts: number, fallback?: Map<number, Spec>, dp = 0) {
  let cost = 0; const missing: number[] = [];
  for (const r of recipe) {
    const spec = priceAt(hist.get(hkey('ingredient', r.ingredient_id)) ?? [], ts) ?? fallback?.get(r.ingredient_id);
    const c = spec ? lineCost(spec, r.qty, r.unit, dp) : null;
    if (c == null) missing.push(r.ingredient_id); else cost += c;
  }
  return { cost: roundTo(cost, dp), missing };
}
/** هزینه‌ی یک واحد از «unit» برای مورد جانبی در لحظه ts (null = قابل محاسبه نیست) */
export const extraRateAt = (hist: HistMap, extraId: number, unit: U, ts: number): number | null => {
  const s = priceAt(hist.get(hkey('extra', extraId)) ?? [], ts); return s ? unitRate(s, unit) : null;
};

export interface TotalsIn { items: { qty: number; sell_price: number; unit_cost: number }[]; extras: { cost: number }[]; discount_pct: number; }
export const validPct = (p: any) => typeof p === 'number' && Number.isInteger(p) && p >= 0 && p <= 100;
/** مبلغ اولیه، تخفیف، مبلغ نهایی، هزینه و سود یک سفارش (همه صحیح، گرد‌شده به تومان). هزینه از تخفیف تأثیر نمی‌گیرد */
export function orderTotals(o: TotalsIn, dp = 0) {
  if (!validPct(o.discount_pct)) fail('order.err.pct');
  const r = (x: number) => roundTo(x, dp);   // مبلغ‌های مشتری (مبلغ اولیه، تخفیف، نهایی) به رقم اعشار ارز گرد می‌شوند (dp=۰ ← صحیح مثل قبل)
  const p = (x: number) => roundTo(x, INTERNAL_DP);   // هزینه و سود حسابداری داخلی‌اند: با دقت داخلی تا جمع روزانه/ماهانه خطای گرد‌کردن جمع نشود
  const gross = r(o.items.reduce((t, i) => t + i.qty * i.sell_price, 0));
  const discount_amt = r((gross * o.discount_pct) / 100);
  const net = r(gross - discount_amt);
  const cost = p(o.items.reduce((t, i) => t + i.qty * i.unit_cost, 0) + o.extras.reduce((t, e) => t + e.cost, 0));
  return { gross, discount_amt, net, cost, profit: p(net - cost), count: o.items.reduce((t, i) => t + i.qty, 0) };
}

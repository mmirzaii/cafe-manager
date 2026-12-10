// تبدیل‌های خالص داده‌ی نسخه 1 → نسخه 2 (هم برای Migration دیتابیس و هم برای بازیابی پشتیبان قدیمی استفاده می‌شود)
import { jToTs } from './jalali'; import { jalaliStrToIso, isoOfTs } from './dates';

export interface V1Sale { id: number; date: string; }
export interface V1SaleItem { id?: number; sale_id: number; product_id: number | null; product_name: string; sell_price: number; unit_cost: number; qty: number; }

/** هر روز فروش نسخه 1 ← یک سفارش «قدیمی» (ساعت ۱۲، تخفیف ۰) با همان snapshotهای قیمت و هزینه */
export function legacyOrders(sales: V1Sale[], items: V1SaleItem[], now: number) {
  const orders: any[] = [], order_items: any[] = [];
  for (const s of [...sales].sort((a, b) => a.id - b.id)) {
    const its = items.filter(i => i.sale_id === s.id); if (!its.length) continue;
    const gross = its.reduce((t, i) => t + i.qty * i.sell_price, 0), cost = its.reduce((t, i) => t + i.qty * i.unit_cost, 0);
    const ts = jToTs(s.date, 12, 0) ?? now; orders.push({ id: s.id, ts, date: s.date, day: jalaliStrToIso(s.date) ?? isoOfTs(ts), discount_pct: 0, gross, discount_amt: 0, net: gross, cost, legacy: 1 });
    for (const i of its) order_items.push({ order_id: s.id, product_id: i.product_id ?? null, product_name: i.product_name, sell_price: i.sell_price, unit_cost: i.unit_cost, qty: i.qty });
  }
  return { orders, order_items };
}
/** هر ماده‌ی موجود ← یک رکورد تاریخچه با قیمت فعلی (قیمتی که تا امروز بوده است، از لحظه‌ی «at») */
export const seedHistory = (type: 'ingredient' | 'extra', rows: any[], at: number) =>
  rows.map(r => ({ item_type: type, item_id: r.id, price: r.price, qty: r.qty, unit: r.unit, pack_size: r.pack_size ?? null, effective_at: at }));

/** هر دو مورد با زمان یکسان برای یک آیتم، رکورد بعدی را ۱ms جلو می‌برد تا ترتیب تاریخچه یکتا و قطعی باشد (ایندکس یکتا روی item+زمان) */
export function dedupeHistory<T extends { id?: number; item_type: string; item_id: number; effective_at: number }>(rows: T[]): { rows: T[]; changed: T[] } {
  const sorted = [...rows].sort((a, b) => a.item_type.localeCompare(b.item_type) || a.item_id - b.item_id || a.effective_at - b.effective_at || (a.id ?? 0) - (b.id ?? 0));
  const changed: T[] = []; let last = ''; let prev = -Infinity;
  const out = sorted.map(r => {
    const k = r.item_type + ':' + r.item_id; if (k !== last) { last = k; prev = -Infinity; }
    let at = r.effective_at; if (at <= prev) { at = prev + 1; const c = { ...r, effective_at: at }; changed.push(c); prev = at; return c; }
    prev = at; return r;
  });
  return { rows: out, changed };
}

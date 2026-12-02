// تبدیل‌های خالص داده‌ی نسخه 1 → نسخه 2 (هم برای Migration دیتابیس و هم برای بازیابی پشتیبان قدیمی استفاده می‌شود)
import { jToTs } from './jalali';

export interface V1Sale { id: number; date: string; }
export interface V1SaleItem { id?: number; sale_id: number; product_id: number | null; product_name: string; sell_price: number; unit_cost: number; qty: number; }

/** هر روز فروش نسخه 1 ← یک سفارش «قدیمی» (ساعت ۱۲، تخفیف ۰) با همان snapshotهای قیمت و هزینه */
export function legacyOrders(sales: V1Sale[], items: V1SaleItem[], now: number) {
  const orders: any[] = [], order_items: any[] = [];
  for (const s of [...sales].sort((a, b) => a.id - b.id)) {
    const its = items.filter(i => i.sale_id === s.id); if (!its.length) continue;
    const gross = its.reduce((t, i) => t + i.qty * i.sell_price, 0), cost = its.reduce((t, i) => t + i.qty * i.unit_cost, 0);
    orders.push({ id: s.id, ts: jToTs(s.date, 12, 0) ?? now, date: s.date, discount_pct: 0, gross, discount_amt: 0, net: gross, cost, legacy: 1 });
    for (const i of its) order_items.push({ order_id: s.id, product_id: i.product_id ?? null, product_name: i.product_name, sell_price: i.sell_price, unit_cost: i.unit_cost, qty: i.qty });
  }
  return { orders, order_items };
}
/** هر ماده‌ی موجود ← یک رکورد تاریخچه با قیمت فعلی (قیمتی که تا امروز بوده است، از لحظه‌ی «at») */
export const seedHistory = (type: 'ingredient' | 'extra', rows: any[], at: number) =>
  rows.map(r => ({ item_type: type, item_id: r.id, price: r.price, qty: r.qty, unit: r.unit, pack_size: r.pack_size ?? null, effective_at: at }));

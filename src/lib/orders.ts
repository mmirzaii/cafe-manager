// ساخت دستورهای ذخیره‌ی سفارش و تغییر قیمت (خالص و قابل تست). هر مجموعه در یک تراکنش اجرا می‌شود.
import { Stmt } from './migrate'; import { orderTotals, sameSpec, nextEffectiveAt } from './pricing'; import { roundTo, INTERNAL_DP } from './precision'; import { Spec } from './units'; import { isoOfTs, isoToJalaliStr } from './dates';

export interface OrderRow { product_id: number; name: string; price: number; cost: number; qty: number; }
export interface OrderExtra { extra_id: number | null; name: string; qty: number; unit: string; rate: number; }
/** هزینه‌ی یک ردیف مورد جانبی؛ پیش‌فرض ۰ (صحیح مثل قبل). برنامه با INTERNAL_DP صدا می‌زند تا گرد‌کردن به ارز فقط روی جمع سفارش انجام شود */
export const extraCost = (e: { rate: number; qty: number }, dp = 0) => roundTo(e.rate * e.qty, dp);

/** dp = رقم اعشار ارز برای جمع‌های سفارش (پیش‌فرض ۰). هزینه‌ی واحد و ردیف‌ها با دقت داخلی ذخیره می‌شوند */
export function buildOrderStmts(o: { id: number; isNew: boolean; ts: number; pct: number; rows: OrderRow[]; extras: OrderExtra[]; dp?: number }) {
  const items = o.rows.filter(r => r.qty > 0);
  const t = orderTotals({ items: items.map(r => ({ qty: r.qty, sell_price: r.price, unit_cost: r.cost })), extras: o.extras.map(e => ({ cost: extraCost(e, INTERNAL_DP) })), discount_pct: o.pct }, o.dp);
  const day = isoOfTs(o.ts); const date = isoToJalaliStr(day);   // day = روز میلادی (مبنای همه‌ی گزارش‌ها)؛ date = آینه‌ی متنی جلالی فقط برای سازگاری با قالب‌های قبلی
  const head: Stmt = o.isNew
    ? { statement: 'INSERT INTO orders(id,ts,date,day,discount_pct,gross,discount_amt,net,cost,legacy) VALUES(?,?,?,?,?,?,?,?,?,0)', values: [o.id, o.ts, date, day, o.pct, t.gross, t.discount_amt, t.net, t.cost] }
    : { statement: 'UPDATE orders SET ts=?,date=?,day=?,discount_pct=?,gross=?,discount_amt=?,net=?,cost=? WHERE id=?', values: [o.ts, date, day, o.pct, t.gross, t.discount_amt, t.net, t.cost, o.id] };
  return { totals: t, stmts: [head,
    { statement: 'DELETE FROM order_items WHERE order_id=?', values: [o.id] }, { statement: 'DELETE FROM order_extras WHERE order_id=?', values: [o.id] },
    ...items.map(r => ({ statement: 'INSERT INTO order_items(order_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(?,?,?,?,?,?)', values: [o.id, r.product_id, r.name, r.price, r.cost, r.qty] })),
    ...o.extras.map(e => ({ statement: 'INSERT INTO order_extras(order_id,extra_id,extra_name,qty,unit,rate,cost) VALUES(?,?,?,?,?,?,?)', values: [o.id, e.extra_id, e.name, e.qty, e.unit, e.rate, extraCost(e, INTERNAL_DP)] }))] as Stmt[] };
}

/** ذخیره‌ی ماده/مورد جانبی: رکورد تاریخچه فقط وقتی مشخصات خرید عوض شده باشد (و با زمان شروع اعتبار اکنون) ساخته می‌شود */
export function buildItemSaveStmts(kind: 'ingredient' | 'extra', table: string, it: { id: number | null; name: string; spec: Spec }, old: (Spec & { id?: number }) | null, histTimes: { effective_at: number }[], now: number): Stmt[] {
  const pk = it.spec.pack_size ?? null; const s = it.spec;
  if (it.id == null || !old)
    return [{ statement: `INSERT INTO ${table}(name,price,qty,unit,pack_size) VALUES(?,?,?,?,?)`, values: [it.name, s.price, s.qty, s.unit, pk] },
      { statement: `INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES(?,(SELECT MAX(id) FROM ${table}),?,?,?,?,?)`, values: [kind, s.price, s.qty, s.unit, pk, now] }];
  const out: Stmt[] = [{ statement: `UPDATE ${table} SET name=?,price=?,qty=?,unit=?,pack_size=? WHERE id=?`, values: [it.name, s.price, s.qty, s.unit, pk, it.id] }];
  if (!sameSpec(s, old)) out.push({ statement: 'INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES(?,?,?,?,?,?,?)', values: [kind, it.id, s.price, s.qty, s.unit, pk, nextEffectiveAt(histTimes, now)] });
  return out;
}

// Migration نسخه 1 → 2 (کاملاً در قالب یک مجموعه دستور که داخل یک تراکنش اجرا می‌شود؛ یا همه اعمال می‌شود یا هیچ)
import { SCHEMA_V2_NEW } from './schema';
import { legacyOrders, seedHistory, dedupeHistory } from './convert'; import { jalaliStrToIso, isoOfTs } from './dates';
export interface Stmt { statement: string; values?: any[]; }
type Q = (sql: string, p?: any[]) => Promise<any[]>;
export const insertStmt = (table: string, row: Record<string, any>): Stmt => {
  const cols = Object.keys(row); return { statement: `INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`, values: cols.map(c => row[c]) };
};
export const setVersionStmt = (v: number): Stmt => ({ statement: `INSERT OR REPLACE INTO meta(key,value) VALUES('schema_version',?)`, values: [String(v)] });

/** نتیجه: ddl = دستورهای ساختاری (همه idempotent)، data = دستورهای داده + ثبت نسخه (در یک تراکنش اتمیک اجرا می‌شوند)
 *  نسخه فقط در انتهای data ثبت می‌شود؛ پس اگر هر مرحله وسط کار قطع شود، دفعه‌ی بعد Migration دوباره و بی‌خطر اجرا می‌شود. */
export async function buildMigration1to2(q: Q, now: number): Promise<{ ddl: string[]; data: Stmt[] }> {
  let hasPack = true; try { await q('SELECT pack_size FROM ingredients LIMIT 1'); } catch { hasPack = false; }
  const ings = await q('SELECT id,price,qty,unit FROM ingredients');
  const sales = await q('SELECT id,date FROM sales'); const items = await q('SELECT * FROM sale_items');
  const ddl: string[] = []; if (!hasPack) ddl.push('ALTER TABLE ingredients ADD COLUMN pack_size INTEGER');
  ddl.push(...SCHEMA_V2_NEW);
  const data: Stmt[] = [{ statement: 'DELETE FROM price_history' }, { statement: 'DELETE FROM orders WHERE legacy=1' }, { statement: 'DELETE FROM order_items WHERE order_id NOT IN (SELECT id FROM orders)' }];   // اجرای مجدد بعد از قطع شدن، داده را دوبل نمی‌کند
  seedHistory('ingredient', ings, now).forEach(r => data.push(insertStmt('price_history', r)));
  const lg = legacyOrders(sales, items, now);
  lg.orders.forEach(({ day: _day, ...o }) => data.push(insertStmt('orders', o)));   // ستون day در نسخه 2 وجود ندارد؛ در مرحله‌ی 2→3 پر می‌شود
  lg.order_items.forEach(i => data.push(insertStmt('order_items', i)));
  data.push(setVersionStmt(2));
  return { ddl, data };
}

/** Migration نسخه 2 (برنامه 1.1.0) → 3 (برنامه 1.2.0):
 *  • ستون orders.day (روز میلادی ISO) اضافه و برای همه‌ی سفارش‌های موجود پر می‌شود؛ مبدأ: تاریخ جلالی ثبت‌شده‌ی خود سفارش (روز کسب‌وکار کاربر)،
 *    و اگر قابل خواندن نبود، روز محلی timestamp. ستون قدیمی orders.date (متن جلالی) دست‌نخورده می‌ماند.
 *  • ایندکس یکتا روی تاریخچه قیمت (آیتم + زمان شروع)؛ اگر در داده‌ی کاربر زمان تکراری باشد قبلش ۱ms جابه‌جا می‌شود تا هیچ رکوردی حذف نشود.
 *  همه‌ی دستورهای داده به‌همراه ثبت نسخه در یک تراکنش اجرا می‌شوند. */
export async function buildMigration2to3(q: Q): Promise<{ ddl: string[]; data: Stmt[] }> {
  let hasDay = true; try { await q('SELECT day FROM orders LIMIT 1'); } catch { hasDay = false; }
  const ddl: string[] = []; if (!hasDay) ddl.push('ALTER TABLE orders ADD COLUMN day TEXT');
  ddl.push('CREATE INDEX IF NOT EXISTS ix_o_day ON orders(day)');
  const data: Stmt[] = [];
  for (const o of await q('SELECT id,ts,date FROM orders')) data.push({ statement: 'UPDATE orders SET day=? WHERE id=?', values: [jalaliStrToIso(o.date) ?? isoOfTs(o.ts), o.id] });
  const { changed } = dedupeHistory(await q('SELECT id,item_type,item_id,effective_at FROM price_history'));
  changed.forEach(r => data.push({ statement: 'UPDATE price_history SET effective_at=? WHERE id=?', values: [r.effective_at, r.id] }));
  data.push(setVersionStmt(3));
  return { ddl, data };
}
/** ایندکس یکتا فقط بعد از رفع تکراری‌ها (در همان مرحله‌ی ddl دوم) ساخته می‌شود */
export const UNIQUE_HISTORY_INDEX = 'CREATE UNIQUE INDEX IF NOT EXISTS ux_ph ON price_history(item_type,item_id,effective_at)';

// ---------- راستی‌آزمایی بعد از Migration ----------
export interface Snapshot { counts: Record<string, number>; sums: { net: number; cost: number; gross: number }; undated: number; }
const SNAP_TABLES = ['ingredients', 'extras', 'products', 'recipe_items', 'price_history', 'orders', 'order_items', 'order_extras', 'expenses'];
export async function snapshot(q: Q): Promise<Snapshot> {
  const counts: Record<string, number> = {}; for (const t of SNAP_TABLES) counts[t] = (await q(`SELECT COUNT(*) c FROM ${t}`))[0].c;
  const [s] = await q('SELECT COALESCE(SUM(net),0) net, COALESCE(SUM(cost),0) cost, COALESCE(SUM(gross),0) gross FROM orders');
  let undated = 0; try { undated = (await q('SELECT COUNT(*) c FROM orders WHERE day IS NULL'))[0].c; } catch { undated = 0; }
  return { counts, sums: { net: s.net, cost: s.cost, gross: s.gross }, undated };
}
/** فهرست مشکلات (خالی = سالم): رکوردی کم یا زیاد نشده، جمع مبالغ سفارش‌ها عوض نشده و همه‌ی سفارش‌ها روز دارند */
export function verifyMigration(before: Snapshot, after: Snapshot): string[] {
  const out: string[] = [];
  for (const t of SNAP_TABLES) if (before.counts[t] !== after.counts[t]) out.push(`${t}: ${before.counts[t]}→${after.counts[t]}`);
  for (const k of ['net', 'cost', 'gross'] as const) if (before.sums[k] !== after.sums[k]) out.push(`sum.${k}: ${before.sums[k]}→${after.sums[k]}`);
  if (after.undated > 0) out.push(`undated: ${after.undated}`);
  return out;
}

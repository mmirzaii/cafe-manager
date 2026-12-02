// Migration نسخه 1 → 2 (کاملاً در قالب یک مجموعه دستور که داخل یک تراکنش اجرا می‌شود؛ یا همه اعمال می‌شود یا هیچ)
import { SCHEMA_V2_NEW } from './schema';
import { legacyOrders, seedHistory } from './convert';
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
  lg.orders.forEach(o => data.push(insertStmt('orders', o))); lg.order_items.forEach(i => data.push(insertStmt('order_items', i)));
  data.push(setVersionStmt(2));
  return { ddl, data };
}

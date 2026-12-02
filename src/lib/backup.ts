// قالب فایل پشتیبان (JSON و Excel)، تشخیص نسخه، تبدیل نسخه 1 → 2 و اعتبارسنجی کامل (خالص؛ بدون دیتابیس)
import { isUnit, compatible, validPackSize, U } from './units';
import { legacyOrders, seedHistory } from './convert';
import { validPct } from './pricing';
import { num } from './fmt';
import { hhmm } from './jalali';
import { readXlsx, writeXlsx, Sheet } from './xlsx';
import { APP_VERSION } from './version';

export const BACKUP_VERSION = 2;
type T = 'int' | 'real' | 'text';
type Col = [key: string, type: T, nullable: boolean, fa: string];
const C = (key: string, type: T, fa: string, nullable = false): Col => [key, type, nullable, fa];
const ITEM_COLS: Col[] = [C('id', 'int', 'شناسه'), C('name', 'text', 'نام'), C('price', 'int', 'قیمت خرید (تومان)'), C('qty', 'real', 'مقدار خرید'), C('unit', 'text', 'واحد'),
  C('pack_size', 'int', 'تعداد داخل هر بسته', true), C('active', 'int', 'فعال (۱=بله)')];
/** جدول‌ها و ستون‌های نسخه 2 (ترتیب مهم است: والدها قبل از فرزندها) */
export const TABLES: { name: string; fa: string; cols: Col[] }[] = [
  { name: 'ingredients', fa: 'مواد اولیه', cols: ITEM_COLS },
  { name: 'extras', fa: 'موارد جانبی', cols: ITEM_COLS },
  { name: 'price_history', fa: 'تاریخچه قیمت', cols: [C('id', 'int', 'شناسه'), C('item_type', 'text', 'نوع (ingredient/extra)'), C('item_id', 'int', 'شناسه آیتم'), C('price', 'int', 'قیمت خرید (تومان)'),
    C('qty', 'real', 'مقدار خرید'), C('unit', 'text', 'واحد'), C('pack_size', 'int', 'تعداد داخل هر بسته', true), C('effective_at', 'int', 'شروع اعتبار (میلی‌ثانیه)')] },
  { name: 'products', fa: 'محصولات', cols: [C('id', 'int', 'شناسه'), C('name', 'text', 'نام'), C('sell_price', 'int', 'قیمت فروش'), C('cost_override', 'int', 'هزینه دستی', true), C('active', 'int', 'فعال (۱=بله)')] },
  { name: 'recipe_items', fa: 'دستور پخت', cols: [C('id', 'int', 'شناسه'), C('product_id', 'int', 'شناسه محصول'), C('ingredient_id', 'int', 'شناسه ماده'), C('qty', 'real', 'مقدار'), C('unit', 'text', 'واحد')] },
  { name: 'orders', fa: 'سفارشات', cols: [C('id', 'int', 'شناسه'), C('ts', 'int', 'زمان ثبت (میلی‌ثانیه)'), C('date', 'text', 'تاریخ جلالی'), C('discount_pct', 'int', 'درصد تخفیف'), C('gross', 'int', 'مبلغ اولیه'),
    C('discount_amt', 'int', 'مبلغ تخفیف'), C('net', 'int', 'مبلغ نهایی'), C('cost', 'int', 'هزینه'), C('legacy', 'int', 'قدیمی (۱=از نسخه ۱)')] },
  { name: 'order_items', fa: 'اقلام سفارش', cols: [C('id', 'int', 'شناسه'), C('order_id', 'int', 'شناسه سفارش'), C('product_id', 'int', 'شناسه محصول', true), C('product_name', 'text', 'نام محصول'),
    C('sell_price', 'int', 'قیمت فروش'), C('unit_cost', 'int', 'هزینه هر عدد'), C('qty', 'int', 'تعداد')] },
  { name: 'order_extras', fa: 'موارد جانبی سفارش', cols: [C('id', 'int', 'شناسه'), C('order_id', 'int', 'شناسه سفارش'), C('extra_id', 'int', 'شناسه مورد جانبی', true), C('extra_name', 'text', 'نام'),
    C('qty', 'real', 'مقدار'), C('unit', 'text', 'واحد'), C('rate', 'real', 'هزینه هر واحد'), C('cost', 'int', 'هزینه')] },
  { name: 'expenses', fa: 'هزینه‌ها', cols: [C('id', 'int', 'شناسه'), C('date', 'text', 'تاریخ'), C('title', 'text', 'عنوان', true), C('amount', 'int', 'مبلغ')] },
];
export type Tables = Record<string, any[]>;
const BY_NAME = Object.fromEntries(TABLES.map(t => [t.name, t]));
export const INFO_SHEET = 'اطلاعات فایل';

const bad = (m: string): never => { throw new Error(m); };

function coerce(v: any, [key, type, nullable]: Col, where: string) {
  if (v === undefined || v === null || v === '') { if (nullable) return null; bad(`${where}: مقدار «${key}» خالی است`); }
  if (type === 'text') return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : bad(`${where}: «${key}» باید متن باشد`);
  const n = typeof v === 'number' ? v : typeof v === 'string' ? num(v) : NaN;
  if (!Number.isFinite(n)) return bad(`${where}: «${key}» باید عدد باشد`);
  if (type === 'int' && !Number.isInteger(n)) return bad(`${where}: «${key}» باید عدد صحیح باشد`);
  return n;
}

/** اعتبارسنجی کامل جدول‌های نسخه 2؛ نتیجه فقط ستون‌های شناخته‌شده را دارد. هر خطا ← Exception (و هیچ تغییری در داده‌ی فعلی اعمال نمی‌شود) */
export function validateTables(input: Tables): Tables {
  const out: Tables = {};
  for (const t of TABLES) {
    const rows = input[t.name]; if (rows === undefined) bad(`جدول «${t.fa}» در فایل نیست`);
    if (!Array.isArray(rows)) bad(`جدول «${t.fa}» معتبر نیست`);
    const ids = new Set<number>();
    out[t.name] = rows.map((r, i) => {
      if (!r || typeof r !== 'object') bad(`«${t.fa}» ردیف ${i + 1}: ساختار نامعتبر`);
      const where = `«${t.fa}» ردیف ${i + 1}`; const o: any = {};
      for (const c of t.cols) o[c[0]] = coerce(r[c[0]], c, where);
      if (ids.has(o.id)) bad(`${where}: شناسه تکراری است`); ids.add(o.id);
      return o;
    });
  }
  const idsOf = (n: string) => new Set(out[n].map(r => r.id));
  const ing = new Map<number, any>(out.ingredients.map(r => [r.id, r]));
  for (const n of ['ingredients', 'extras']) out[n].forEach((r, i) => {
    const w = `«${BY_NAME[n].fa}» ردیف ${i + 1}`;
    if (!r.name.trim()) bad(`${w}: نام خالی است`);
    if (!isUnit(r.unit)) bad(`${w}: واحد «${r.unit}» نامعتبر است`);
    if (!(r.qty > 0)) bad(`${w}: مقدار خرید باید بیشتر از صفر باشد`);
    if (r.price < 0) bad(`${w}: قیمت منفی است`);
    if (r.pack_size !== null && !validPackSize(r.pack_size)) bad(`${w}: تعداد داخل بسته باید عدد صحیح مثبت باشد`);
    if (r.pack_size !== null && r.unit !== 'pack') bad(`${w}: تعداد داخل بسته فقط برای واحد «بسته» معتبر است`);
    if (r.active !== 0 && r.active !== 1) bad(`${w}: مقدار «فعال» نامعتبر است`);
  });
  const ex = idsOf('extras'), ig = idsOf('ingredients');
  out.price_history.forEach((r, i) => {
    const w = `«تاریخچه قیمت» ردیف ${i + 1}`;
    if (r.item_type !== 'ingredient' && r.item_type !== 'extra') bad(`${w}: نوع نامعتبر`);
    if (!(r.item_type === 'ingredient' ? ig : ex).has(r.item_id)) bad(`${w}: آیتم مربوطه وجود ندارد`);
    if (!isUnit(r.unit) || !(r.qty > 0) || r.price < 0 || r.effective_at < 0) bad(`${w}: مقادیر نامعتبر`);
    if (r.pack_size !== null && !validPackSize(r.pack_size)) bad(`${w}: تعداد داخل بسته نامعتبر`);
  });
  const pr = idsOf('products');
  out.products.forEach((r, i) => { if (r.sell_price < 0 || (r.cost_override !== null && r.cost_override < 0) || !r.name.trim()) bad(`«محصولات» ردیف ${i + 1}: مقادیر نامعتبر`); });
  out.recipe_items.forEach((r, i) => {
    const w = `«دستور پخت» ردیف ${i + 1}`;
    if (!pr.has(r.product_id)) bad(`${w}: محصول مربوطه وجود ندارد`); if (!ig.has(r.ingredient_id)) bad(`${w}: ماده مربوطه وجود ندارد`);
    if (!isUnit(r.unit) || !(r.qty > 0)) bad(`${w}: مقدار یا واحد نامعتبر`);
    if (!compatible(ing.get(r.ingredient_id).unit as U, r.unit as U)) bad(`${w}: واحد با ماده ناسازگار است`);
  });
  const ord = new Map<number, any>(out.orders.map(r => [r.id, r]));
  const sums = new Map<number, { gross: number; cost: number }>(); out.orders.forEach(o => sums.set(o.id, { gross: 0, cost: 0 }));
  out.order_items.forEach((r, i) => {
    const w = `«اقلام سفارش» ردیف ${i + 1}`; const s = sums.get(r.order_id); if (!s) return bad(`${w}: سفارش مربوطه وجود ندارد`);
    if (!(r.qty > 0) || r.sell_price < 0 || r.unit_cost < 0) bad(`${w}: مقادیر نامعتبر`);
    s.gross += r.qty * r.sell_price; s.cost += r.qty * r.unit_cost;
  });
  out.order_extras.forEach((r, i) => {
    const w = `«موارد جانبی سفارش» ردیف ${i + 1}`; const s = sums.get(r.order_id); if (!s) return bad(`${w}: سفارش مربوطه وجود ندارد`);
    if (!isUnit(r.unit) || !(r.qty > 0) || r.cost < 0 || r.rate < 0) bad(`${w}: مقادیر نامعتبر`);
    s.cost += r.cost;
  });
  out.orders.forEach((o, i) => {
    const w = `«سفارشات» ردیف ${i + 1}`; const s = sums.get(o.id)!;
    if (!validPct(o.discount_pct)) bad(`${w}: درصد تخفیف باید عدد صحیح بین ۰ تا ۱۰۰ باشد`);
    if (o.ts < 0 || !/^\d{4}\/\d{2}\/\d{2}$/.test(o.date) || (o.legacy !== 0 && o.legacy !== 1)) bad(`${w}: تاریخ یا زمان نامعتبر`);
    if (o.gross !== s.gross || o.discount_amt !== Math.round((o.gross * o.discount_pct) / 100) || o.net !== o.gross - o.discount_amt || o.cost !== s.cost) bad(`${w}: مبالغ سفارش با اقلام آن نمی‌خواند (فایل خراب یا دستکاری‌شده)`);
  });
  void ord;
  return out;
}

/** هر ساختار شناخته‌شده (JSON نسخه 1 یا 2) ← جدول‌های نسخه 2 اعتبارسنجی‌شده */
export function normalizeBackup(d: any, now = Date.now()): { tables: Tables; sourceVersion: number } {
  if (!d || typeof d !== 'object' || d.app !== 'cafe-manager' || typeof d.tables !== 'object' || !d.tables) bad('فایل پشتیبان معتبر نیست');
  const v = Number(d.version);
  if (v > BACKUP_VERSION) bad(`این فایل مربوط به نسخه‌ی جدیدتری از برنامه است (قالب ${v}). ابتدا برنامه را به‌روز کنید`);
  if (v === 2) return { tables: validateTables(d.tables), sourceVersion: 2 };
  if (v !== 1) return bad('نسخه‌ی فایل پشتیبان پشتیبانی نمی‌شود');
  const t = d.tables; for (const n of ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items']) if (!Array.isArray(t[n])) bad(`جدول «${n}» در فایل نسخه ۱ نیست`);
  const at = Date.parse(d.exportedAt); const stamp = Number.isFinite(at) ? at : now;
  const ingredients = t.ingredients.map((r: any) => ({ ...r, pack_size: null }));
  const lg = legacyOrders(t.sales, t.sale_items, stamp);
  const v2: Tables = {
    ingredients, extras: [], price_history: seedHistory('ingredient', ingredients, stamp).map((r, i) => ({ id: i + 1, ...r })),
    products: t.products, recipe_items: t.recipe_items,
    orders: lg.orders, order_items: lg.order_items.map((r, i) => ({ id: i + 1, ...r })), order_extras: [], expenses: Array.isArray(t.expenses) ? t.expenses : [],
  };
  return { tables: validateTables(v2), sourceVersion: 1 };
}

export const buildBackupJson = (tables: Tables, exportedAt = new Date()) =>
  JSON.stringify({ app: 'cafe-manager', version: BACKUP_VERSION, appVersion: APP_VERSION, exportedAt: exportedAt.toISOString(), tables });
export function parseBackupJson(text: string, now = Date.now()) {
  let d: any; try { d = JSON.parse(text); } catch { return bad('فایل پشتیبان معتبر نیست (JSON خراب است)'); }
  return normalizeBackup(d, now);
}

// ---------- Excel ----------
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hhmm(ms)}`; };
export async function buildBackupXlsx(tables: Tables, exportedAt = new Date(), out: 'base64' | 'uint8array' = 'uint8array') {
  const info: Sheet = { name: INFO_SHEET, widths: [22, 40], rows: [['کلید', 'مقدار'], ['app', 'cafe-manager'], ['version', BACKUP_VERSION], ['appVersion', APP_VERSION], ['exportedAt', exportedAt.toISOString()],
    ['توضیح', 'این فایل برای بازیابی در برنامه ساخته شده است. نام Sheetها و عنوان ستون‌ها را تغییر ندهید.']] };
  const sheets: Sheet[] = [info];
  for (const t of TABLES) {
    const extra: [string, (r: any) => string][] = t.name === 'orders' ? [['تاریخ و ساعت (فقط نمایشی)', r => `${r.date} ${hhmm(r.ts)}`]] : t.name === 'price_history' ? [['زمان شروع اعتبار (فقط نمایشی)', r => stamp(r.effective_at)]] : [];
    sheets.push({ name: t.fa, widths: [...t.cols.map(c => Math.max(12, c[3].length + 4)), ...extra.map(e => e[0].length + 6)],
      rows: [[...t.cols.map(c => c[3]), ...extra.map(e => e[0])], ...(tables[t.name] ?? []).map(r => [...t.cols.map(c => r[c[0]] ?? null), ...extra.map(e => e[1](r))])] });
  }
  return writeXlsx(sheets, out);
}
export async function parseBackupXlsx(data: ArrayBuffer | Uint8Array, now = Date.now()) {
  const sheets = await readXlsx(data); const get = (n: string) => sheets.find(s => s.name === n);
  const info = get(INFO_SHEET); if (!info) bad('فایل Excel پشتیبان این برنامه نیست (Sheet «اطلاعات فایل» پیدا نشد)');
  const kv: Record<string, any> = {}; info!.rows.slice(1).forEach(r => { if (r[0] != null) kv[String(r[0])] = r[1]; });
  const tables: Tables = {};
  for (const t of TABLES) {
    const sh = get(t.fa); if (!sh) bad(`Sheet «${t.fa}» در فایل Excel نیست`);
    const head = (sh!.rows[0] ?? []).map(h => (h == null ? '' : String(h).trim())); const idx = t.cols.map(c => { const k = head.indexOf(c[3]); return k >= 0 ? k : head.indexOf(c[0]); });
    t.cols.forEach((c, k) => { if (idx[k] < 0 && !c[2]) bad(`Sheet «${t.fa}»: ستون «${c[3]}» پیدا نشد`); });
    tables[t.name] = sh!.rows.slice(1).filter(r => r.some(v => v !== null && v !== undefined && v !== '')).map(r => Object.fromEntries(t.cols.map((c, k) => [c[0], idx[k] >= 0 ? r[idx[k]] ?? null : null])));
  }
  return normalizeBackup({ app: kv.app, version: kv.version, exportedAt: kv.exportedAt, tables }, now);
}

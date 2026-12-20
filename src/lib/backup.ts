// قالب فایل پشتیبان (JSON و Excel)، تشخیص نسخه، تبدیل نسخه‌های 1 و 2 → 3 و اعتبارسنجی کامل (خالص؛ بدون دیتابیس)
// نسخه‌های قالب: 1 = برنامه 1.0.0 ، 2 = برنامه 1.1.0 ، 3 = برنامه 1.2.0 (ستون orders.day + تنظیمات زبان/تقویم) ، 4 = برنامه 1.2.1 (واحد پول در تنظیمات)
import { isUnit, compatible, validPackSize, U } from './units';
import { legacyOrders, seedHistory, dedupeHistory } from './convert';
import { validPct } from './pricing'; import { matchesRounding } from './precision';
import { num } from './fmt';
import { isValidIso, jalaliStrToIso, isoOfTs, isoToJalaliStr, clockOf } from './dates';
import { readXlsx, writeXlsx, Sheet } from './xlsx';
import { APP_VERSION } from './version';
import { fail } from './errors';
import { Settings, isLang, isCalendar, SETTING_KEYS } from './settings'; import { isCurrency, LEGACY_CURRENCY } from './currency';
import { TABLE_LABELS, COL_LABELS, LABEL_ALIASES, INFO_SHEET, INFO_NOTE, INFO_HEAD, INFO_NOTE_KEY, DISPLAY_COLS } from '../i18n/backupLabels';
import type { Lang } from '../i18n/names';

export const BACKUP_VERSION = 4;
type T = 'int' | 'real' | 'text';
/** [کلید ستون، نوع، nullable، از کدام نسخه‌ی قالب وجود دارد] */
type Col = [key: string, type: T, nullable: boolean, since?: number];
const c = (key: string, type: T, nullable = false, since?: number): Col => [key, type, nullable, since];
const ITEM_COLS: Col[] = [c('id', 'int'), c('name', 'text'), c('price', 'real'), c('qty', 'real'), c('unit', 'text'), c('pack_size', 'int', true), c('active', 'int')];
/** جدول‌ها و ستون‌های قالب 3 (ترتیب مهم است: والدها قبل از فرزندها) */
export const TABLES: { name: string; cols: Col[] }[] = [
  { name: 'ingredients', cols: ITEM_COLS },
  { name: 'extras', cols: ITEM_COLS },
  { name: 'price_history', cols: [c('id', 'int'), c('item_type', 'text'), c('item_id', 'int'), c('price', 'real'), c('qty', 'real'), c('unit', 'text'), c('pack_size', 'int', true), c('effective_at', 'int')] },
  { name: 'products', cols: [c('id', 'int'), c('name', 'text'), c('sell_price', 'real'), c('cost_override', 'real', true), c('active', 'int')] },
  { name: 'recipe_items', cols: [c('id', 'int'), c('product_id', 'int'), c('ingredient_id', 'int'), c('qty', 'real'), c('unit', 'text')] },
  { name: 'orders', cols: [c('id', 'int'), c('ts', 'int'), c('date', 'text'), c('day', 'text', false, 3), c('discount_pct', 'int'), c('gross', 'real'), c('discount_amt', 'real'), c('net', 'real'), c('cost', 'real'), c('legacy', 'int')] },
  { name: 'order_items', cols: [c('id', 'int'), c('order_id', 'int'), c('product_id', 'int', true), c('product_name', 'text'), c('sell_price', 'real'), c('unit_cost', 'real'), c('qty', 'int')] },
  { name: 'order_extras', cols: [c('id', 'int'), c('order_id', 'int'), c('extra_id', 'int', true), c('extra_name', 'text'), c('qty', 'real'), c('unit', 'text'), c('rate', 'real'), c('cost', 'real')] },
  { name: 'expenses', cols: [c('id', 'int'), c('date', 'text'), c('title', 'text', true), c('amount', 'real')] },
];
export type Tables = Record<string, any[]>;
/** تنظیماتی که در پشتیبان بوده و هنگام بازیابی اعمال می‌شود (فقط موارد معتبر؛ بقیه دست‌نخورده می‌ماند) */
export type RestoredSettings = Partial<Settings>;
export interface Normalized { tables: Tables; sourceVersion: number; settings: RestoredSettings | null; /** پشتیبان واحد پول نداشت (یا نامعتبر بود) ← مبالغ قدیمی «تومان» بودند و همان ثبت می‌شود */ legacyCurrency: boolean; }
const tk = (name: string) => '@table.' + name;

function coerce(v: any, [key, type, nullable]: Col, table: string, row: number) {
  const P = { table: tk(table), row, field: key };
  if (v === undefined || v === null || v === '') { if (nullable) return null; return fail('backup.err.empty', P); }
  if (type === 'text') return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fail('backup.err.notText', P);
  const n = typeof v === 'number' ? v : typeof v === 'string' ? num(v) : NaN;
  if (!Number.isFinite(n)) return fail('backup.err.notNumber', P);
  if (type === 'int' && !Number.isInteger(n)) return fail('backup.err.notInteger', P);
  return n;
}

/** اعتبارسنجی کامل جدول‌های قالب 3؛ نتیجه فقط ستون‌های شناخته‌شده را دارد. هر خطا ← AppError (و هیچ تغییری در داده‌ی فعلی اعمال نمی‌شود) */
export function validateTables(input: Tables): Tables {
  const out: Tables = {};
  for (const t of TABLES) {
    const rows = input[t.name];
    if (rows === undefined) fail('backup.err.noTable', { table: tk(t.name) });
    if (!Array.isArray(rows)) fail('backup.err.tableInvalid', { table: tk(t.name) });
    const ids = new Set<number>();
    out[t.name] = rows.map((r, i) => {
      const P = { table: tk(t.name), row: i + 1 };
      if (!r || typeof r !== 'object') fail('backup.err.rowStruct', P);
      const o: any = {}; for (const col of t.cols) o[col[0]] = coerce(r[col[0]], col, t.name, i + 1);
      if (ids.has(o.id)) fail('backup.err.dupId', P); ids.add(o.id);
      return o;
    });
  }
  const idsOf = (n: string) => new Set(out[n].map(r => r.id));
  const ing = new Map<number, any>(out.ingredients.map(r => [r.id, r]));
  for (const n of ['ingredients', 'extras']) out[n].forEach((r, i) => {
    const P = { table: tk(n), row: i + 1 };
    if (!r.name.trim()) fail('backup.err.nameEmpty', P);
    if (!isUnit(r.unit)) fail('backup.err.unit', { ...P, unit: r.unit });
    if (!(r.qty > 0)) fail('backup.err.qtyPositive', P);
    if (r.price < 0) fail('backup.err.priceNegative', P);
    if (r.pack_size !== null && !validPackSize(r.pack_size)) fail('backup.err.packSize', P);
    if (r.pack_size !== null && r.unit !== 'pack') fail('backup.err.packSizeOnlyPack', P);
    if (r.active !== 0 && r.active !== 1) fail('backup.err.activeFlag', P);
  });
  const ex = idsOf('extras'), ig = idsOf('ingredients');
  out.price_history.forEach((r, i) => {
    const P = { table: tk('price_history'), row: i + 1 };
    if (r.item_type !== 'ingredient' && r.item_type !== 'extra') fail('backup.err.histType', P);
    if (!(r.item_type === 'ingredient' ? ig : ex).has(r.item_id)) fail('backup.err.histRef', P);
    if (!isUnit(r.unit) || !(r.qty > 0) || r.price < 0 || r.effective_at < 0) fail('backup.err.histValues', P);
    if (r.pack_size !== null && !validPackSize(r.pack_size)) fail('backup.err.packSize', P);
  });
  out.price_history = dedupeHistory(out.price_history).rows;   // زمان‌های تکراری یک آیتم، بی‌حذف رکورد، یکتا می‌شوند
  const pr = idsOf('products');
  out.products.forEach((r, i) => { if (r.sell_price < 0 || (r.cost_override !== null && r.cost_override < 0) || !r.name.trim()) fail('backup.err.productValues', { table: tk('products'), row: i + 1 }); });
  out.recipe_items.forEach((r, i) => {
    const P = { table: tk('recipe_items'), row: i + 1 };
    if (!pr.has(r.product_id)) fail('backup.err.recipeProduct', P); if (!ig.has(r.ingredient_id)) fail('backup.err.recipeIngredient', P);
    if (!isUnit(r.unit) || !(r.qty > 0)) fail('backup.err.recipeValues', P);
    if (!compatible(ing.get(r.ingredient_id).unit as U, r.unit as U)) fail('backup.err.recipeUnit', P);
  });
  const sums = new Map<number, { gross: number; cost: number }>(); out.orders.forEach(o => sums.set(o.id, { gross: 0, cost: 0 }));
  out.order_items.forEach((r, i) => {
    const P = { table: tk('order_items'), row: i + 1 }; const s = sums.get(r.order_id); if (!s) return fail('backup.err.itemOrder', P);
    if (!(r.qty > 0) || r.sell_price < 0 || r.unit_cost < 0) fail('backup.err.itemValues', P);
    s.gross += r.qty * r.sell_price; s.cost += r.qty * r.unit_cost;
  });
  out.order_extras.forEach((r, i) => {
    const P = { table: tk('order_extras'), row: i + 1 }; const s = sums.get(r.order_id); if (!s) return fail('backup.err.extraOrder', P);
    if (!isUnit(r.unit) || !(r.qty > 0) || r.cost < 0 || r.rate < 0) fail('backup.err.extraValues', P);
    s.cost += r.cost;
  });
  out.orders.forEach((o, i) => {
    const P = { table: tk('orders'), row: i + 1 }; const s = sums.get(o.id)!;
    if (!validPct(o.discount_pct)) fail('backup.err.orderPct', P);
    if (o.ts < 0 || !isValidIso(o.day) || (o.legacy !== 0 && o.legacy !== 1)) fail('backup.err.orderTime', P);
    if (o.date !== isoToJalaliStr(o.day)) fail('backup.err.orderDayMismatch', P);
    // مبلغ‌ها ممکن است اعشاری باشند (ارزهای اعشاری): هر مقدار باید گردشده‌ی مقدار دقیقِ اقلامش باشد (نه لزوماً صحیح)
    if (!matchesRounding(o.gross, s.gross) || !matchesRounding(o.discount_amt, (o.gross * o.discount_pct) / 100) || !matchesRounding(o.net, o.gross - o.discount_amt) || !matchesRounding(o.cost, s.cost)) fail('backup.err.orderTotals', P);
  });
  return out;
}

/** روز میلادی سفارش‌هایی که فقط تاریخ جلالی دارند (قالب 1 و 2) */
const withDay = (orders: any[]) => orders.map(o => (o && typeof o === 'object' && (o.day === undefined || o.day === null || o.day === '') ? { ...o, day: jalaliStrToIso(String(o.date ?? '')) ?? (Number.isFinite(o.ts) ? isoOfTs(o.ts) : undefined) } : o));

/** هر ساختار شناخته‌شده (JSON قالب 1، 2 یا 3) ← جدول‌های قالب 3 اعتبارسنجی‌شده */
/** تنظیمات داخل فایل ← فقط موارد معتبر. واحد پول: اگر در فایل نبود/نامعتبر بود ← تومان (همان واحدی که مبالغ نسخه‌های قبلی داشتند؛ هرگز خودکار دلار نمی‌شود) */
function readSettings(raw: any, version: number): { settings: RestoredSettings; legacyCurrency: boolean } {
  const o = raw && typeof raw === 'object' ? raw : {}; const settings: RestoredSettings = {};
  if (isLang(o.lang)) settings.lang = o.lang; if (isCalendar(o.calendar)) settings.calendar = o.calendar;
  const ok = version >= 4 && isCurrency(o.currency); settings.currency = ok ? o.currency : LEGACY_CURRENCY;
  return { settings, legacyCurrency: !ok };
}
/** هر ساختار شناخته‌شده (JSON قالب 1 تا 4) ← جدول‌های قالب جاری اعتبارسنجی‌شده */
export function normalizeBackup(d: any, now = Date.now()): Normalized {
  if (!d || typeof d !== 'object' || d.app !== 'cafe-manager' || typeof d.tables !== 'object' || !d.tables) fail('backup.err.notValid');
  const v = Number(d.version);
  if (v > BACKUP_VERSION) fail('backup.err.newer', { v });
  if (!(v >= 1)) return fail('backup.err.unsupportedVersion');
  const { settings, legacyCurrency } = readSettings(d.settings, v);
  if (v >= 3) return { tables: validateTables(d.tables), sourceVersion: v, settings, legacyCurrency };
  if (v === 2) { const t = d.tables; return { tables: validateTables({ ...t, orders: Array.isArray(t.orders) ? withDay(t.orders) : t.orders }), sourceVersion: 2, settings, legacyCurrency }; }
  if (v !== 1) return fail('backup.err.unsupportedVersion');
  const t = d.tables; for (const n of ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items']) if (!Array.isArray(t[n])) fail('backup.err.v1Missing', { name: n });
  const at = Date.parse(d.exportedAt); const stamp = Number.isFinite(at) ? at : now;
  const ingredients = t.ingredients.map((r: any) => ({ ...r, pack_size: null }));
  const lg = legacyOrders(t.sales, t.sale_items, stamp);
  const v3: Tables = {
    ingredients, extras: [], price_history: seedHistory('ingredient', ingredients, stamp).map((r, i) => ({ id: i + 1, ...r })),
    products: t.products, recipe_items: t.recipe_items,
    orders: lg.orders, order_items: lg.order_items.map((r, i) => ({ id: i + 1, ...r })), order_extras: [], expenses: Array.isArray(t.expenses) ? t.expenses : [],
  };
  return { tables: validateTables(v3), sourceVersion: 1, settings, legacyCurrency };
}

export const buildBackupJson = (tables: Tables, exportedAt = new Date(), settings?: Settings | null) =>
  JSON.stringify({ app: 'cafe-manager', version: BACKUP_VERSION, appVersion: APP_VERSION, exportedAt: exportedAt.toISOString(), ...(settings ? { settings } : {}), tables });
export function parseBackupJson(text: string, now = Date.now()) {
  let d: any; try { d = JSON.parse(text); } catch { return fail('backup.err.badJson'); }
  return normalizeBackup(d, now);
}

// ---------- Excel ----------
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${clockOf(ms)}`; };
export async function buildBackupXlsx(tables: Tables, exportedAt = new Date(), out: 'base64' | 'uint8array' = 'uint8array', lang: Lang = 'fa', settings?: Settings | null) {
  const info: Sheet = { name: INFO_SHEET[lang], widths: [22, 40], rows: [[INFO_HEAD[0][lang], INFO_HEAD[1][lang]], ['app', 'cafe-manager'], ['version', BACKUP_VERSION], ['appVersion', APP_VERSION], ['exportedAt', exportedAt.toISOString()],
    ...(settings ? [[SETTING_KEYS.lang, settings.lang], [SETTING_KEYS.calendar, settings.calendar], [SETTING_KEYS.currency, settings.currency]] : []), [INFO_NOTE_KEY[lang], INFO_NOTE[lang]]] };
  const sheets: Sheet[] = [info];
  for (const t of TABLES) {
    const extra: [string, (r: any) => string][] = t.name === 'orders' ? [[DISPLAY_COLS.orders[lang], r => `${r.day} ${clockOf(r.ts)}`]] : t.name === 'price_history' ? [[DISPLAY_COLS.price_history[lang], r => stamp(r.effective_at)]] : [];
    const heads = t.cols.map(col => COL_LABELS[t.name][col[0]][lang]);
    sheets.push({ name: TABLE_LABELS[t.name][lang], widths: [...heads.map(h => Math.max(12, h.length + 4)), ...extra.map(e => e[0].length + 6)],
      rows: [[...heads, ...extra.map(e => e[0])], ...(tables[t.name] ?? []).map(r => [...t.cols.map(col => r[col[0]] ?? null), ...extra.map(e => e[1](r))])] });
  }
  return writeXlsx(sheets, out);
}
export async function parseBackupXlsx(data: ArrayBuffer | Uint8Array, now = Date.now()): Promise<Normalized> {
  const sheets = await readXlsx(data); const find = (names: string[]) => sheets.find(s => names.includes(s.name));
  const info = find([INFO_SHEET.fa, INFO_SHEET.en]); if (!info) fail('backup.err.excelNoInfo');
  const kv: Record<string, any> = {}; info!.rows.slice(1).forEach(r => { if (r[0] != null) kv[String(r[0])] = r[1]; });
  const version = Number(kv.version); const tables: Tables = {};
  for (const t of TABLES) {
    const labels = TABLE_LABELS[t.name]; const sh = find([labels.fa, labels.en, t.name]); if (!sh) fail('backup.err.excelNoSheet', { sheet: labels.fa });
    const head = (sh!.rows[0] ?? []).map(h => (h == null ? '' : String(h).trim()));
    const idx = t.cols.map(col => { const L = COL_LABELS[t.name][col[0]]; return [L.fa, L.en, col[0], ...(LABEL_ALIASES[L.fa] ?? []), ...(LABEL_ALIASES[L.en] ?? [])].map(x => head.indexOf(x)).find(k => k >= 0) ?? -1; });
    t.cols.forEach((col, k) => { if (idx[k] < 0 && !col[2] && !(col[3] && col[3] > version)) fail('backup.err.excelNoColumn', { sheet: labels.fa, column: COL_LABELS[t.name][col[0]].fa }); });
    tables[t.name] = sh!.rows.slice(1).filter(r => r.some(v => v !== null && v !== undefined && v !== '')).map(r => Object.fromEntries(t.cols.map((col, k) => [col[0], idx[k] >= 0 ? r[idx[k]] ?? null : null])));
  }
  const settings = kv[SETTING_KEYS.lang] || kv[SETTING_KEYS.calendar] || kv[SETTING_KEYS.currency] ? { lang: kv[SETTING_KEYS.lang], calendar: kv[SETTING_KEYS.calendar], currency: kv[SETTING_KEYS.currency] } : undefined;
  return normalizeBackup({ app: kv.app, version: kv.version, exportedAt: kv.exportedAt, tables, ...(settings ? { settings } : {}) }, now);
}

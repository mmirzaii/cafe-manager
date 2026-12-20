import { SCHEMA_V1 } from './schema'; import { buildMigration1to2, buildMigration2to3, UNIQUE_HISTORY_INDEX, insertStmt, Stmt, snapshot, verifyMigration } from './migrate';
import { SCHEMA_VERSION } from './version'; import { fail } from './errors';
import { TABLES, Tables, buildBackupJson, buildBackupXlsx, parseBackupJson, parseBackupXlsx, Normalized, RestoredSettings } from './backup';
import { openDriver, query, runOne, execDdl, execSet } from './driver'; import { writePrivateFile, deliverFile } from './platform';
import { Settings, DEFAULT_SETTINGS, settingStmts, restoredSettingStmts, settingsFromRows, resolveSettings, SETTINGS_SELECT, SETTINGS_PARAMS, EXISTING_INSTALL_SQL } from './settings'; import type { Lang } from './dates';
export const q = query, run = runOne, tx = execSet;

/** باز کردن دیتابیس موجود، ساخت جدول‌های ناموجود (روی دیتابیس موجود هیچ تغییری نمی‌دهد) و ارتقای نسخه‌به‌نسخه. برمی‌گرداند: تنظیمات کاربر */
export async function initDb(): Promise<Settings> {
  await openDriver();
  const existingInstall = (await q(EXISTING_INSTALL_SQL)).length > 0;   // باید قبل از ساخت جدول‌ها بررسی شود
  await execDdl(SCHEMA_V1);                                       // فقط CREATE ... IF NOT EXISTS
  const init = resolveSettings(await q(SETTINGS_SELECT, SETTINGS_PARAMS), existingInstall);
  if (init.toWrite.length) await tx(init.toWrite);                // نصب تازه: انگلیسی+میلادی ؛ نصب موجودِ بدون تنظیم: فارسی+شمسی ؛ تنظیم ذخیره‌شده: دست‌نخورده
  await migrate();
  try { await execDdl([UNIQUE_HISTORY_INDEX]); } catch { /* ایندکس تکمیلی است؛ بدون آن هم برنامه درست کار می‌کند */ }
  return loadSettings();
}
/** نسخه‌ی ساختار دیتابیس؛ دیتابیس 1.0.0 مقدار meta ندارد ← 1 */
const schemaVersion = async () => Number((await q(`SELECT value FROM meta WHERE key='schema_version'`))[0]?.value ?? 1);
const V2_TABLES = ['ingredients', 'extras', 'price_history', 'products', 'recipe_items', 'orders', 'order_items', 'order_extras', 'expenses'];
async function migrate() {
  let v = await schemaVersion();
  if (v > SCHEMA_VERSION) fail('db.err.newerData');
  if (v < 2) {
    try { await safetyCopy('pre-migration-v1', 1, ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items', 'expenses']); } catch { /* کپی ایمن بهترین‌تلاش است؛ خود Migration اتمیک است */ }
    const m = await buildMigration1to2(q, Date.now());
    await execDdl(m.ddl); await tx(m.data);                       // داده + ثبت نسخه در یک تراکنش: یا کامل اعمال می‌شود یا هیچ
    v = 2;
  }
  if (v < 3) {
    try { await safetyCopy('pre-migration-v2', 2, V2_TABLES); } catch { /* مثل بالا */ }
    const before = await snapshot(q);
    const m = await buildMigration2to3(q);
    await execDdl(m.ddl); await tx(m.data);
    const problems = verifyMigration(before, await snapshot(q));   // شمارش رکوردها و جمع مبالغ باید دقیقاً مثل قبل باشد
    if (problems.length) fail('db.err.integrity', { detail: problems.join(', ') });
  }
}

// ---- تنظیمات (جدول meta) ----
export const loadSettings = async (): Promise<Settings> => settingsFromRows(await q(SETTINGS_SELECT, SETTINGS_PARAMS));
export const saveSettings = (s: Settings) => tx(settingStmts(s));

// ---- پشتیبان‌گیری (قالب 3؛ قالب‌های 1 و 2 هنگام بازیابی شناسایی و تبدیل می‌شوند) ----
export const readAllTables = async (): Promise<Tables> => { const t: Tables = {}; for (const x of TABLES) t[x.name] = await q(`SELECT * FROM ${x.name} ORDER BY id`); return t; };
/** نسخه‌ی ایمن از وضعیت فعلی در حافظه‌ی خصوصی برنامه (قبل از Migration/بازیابی)، به قالبی که همین برنامه بازیابی می‌کند */
async function safetyCopy(label: string, version: number, names: string[]) {
  const tables: any = {}; for (const n of names) tables[n] = await q(`SELECT * FROM ${n}`);
  await writePrivateFile(`safety/${label}-${Date.now()}.json`, JSON.stringify({ app: 'cafe-manager', version, exportedAt: new Date().toISOString(), tables }));
}
export type BackupFormat = 'json' | 'xlsx';
export async function exportBackup(format: BackupFormat, lang: Lang) {
  const tables = await readAllTables(); const now = new Date(); const settings = await loadSettings(); const name = `cafe-backup-${now.toISOString().slice(0, 10)}.${format}`;
  if (format === 'json') return deliverFile(name, { text: buildBackupJson(tables, now, settings) });
  return deliverFile(name, { bytes: (await buildBackupXlsx(tables, now, 'uint8array', lang, settings)) as Uint8Array });
}
/** خواندن و اعتبارسنجی فایل (JSON یا Excel، قالب 1 تا 3) بدون هیچ تغییری در دیتابیس */
export async function readBackupFile(file: File): Promise<Normalized> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.length > 1 && buf[0] === 0x50 && buf[1] === 0x4b) return parseBackupXlsx(buf);          // «PK» = zip = xlsx
  return parseBackupJson(new TextDecoder('utf-8').decode(buf));
}
/** جایگزینی کامل اطلاعات با جدول‌های اعتبارسنجی‌شده؛ اتمیک: در صورت هر خطا همه‌چیز به حالت قبل برمی‌گردد */
export async function restoreTables(tables: Tables, settings?: RestoredSettings | null) {
  try { await writePrivateFile(`safety/pre-restore-${Date.now()}.json`, buildBackupJson(await readAllTables(), new Date(), await loadSettings())); } catch { fail('backup.err.safetyCopy'); }
  const set: Stmt[] = [];
  for (const t of [...TABLES].reverse()) set.push({ statement: `DELETE FROM ${t.name}` });
  for (const t of TABLES) for (const r of tables[t.name]) set.push(insertStmt(t.name, r));
  if (settings) set.push(...restoredSettingStmts(settings));   // فقط تنظیم‌های معتبرِ فایل؛ بقیه دست‌نخورده
  await tx(set);
}
export const counts = (t: Tables) => Object.fromEntries(TABLES.map(x => [x.name, t[x.name].length]));
export { DEFAULT_SETTINGS };

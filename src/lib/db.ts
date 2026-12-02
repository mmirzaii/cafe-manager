import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SCHEMA_V1 } from './schema'; import { buildMigration1to2, insertStmt, Stmt } from './migrate'; import { SCHEMA_VERSION } from './version';
import { TABLES, Tables, buildBackupJson, buildBackupXlsx, parseBackupJson, parseBackupXlsx } from './backup';
const sqlite = new SQLiteConnection(CapacitorSQLite); let conn: SQLiteDBConnection;
const web = () => Capacitor.getPlatform() === 'web';
// ---- وب (فقط برای توسعه در مرورگر): sql.js + ذخیره در IndexedDB ----
let wdb: any;
const idb = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('cafe', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbGet = async () => { const db = await idb(); return new Promise<Uint8Array | undefined>((res, rej) => { const r = db.transaction('kv').objectStore('kv').get('db'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
const idbSet = async (v: Uint8Array) => { const db = await idb(); return new Promise<void>((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'db'); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };
const persist = async () => { if (web()) await idbSet(wdb.export()); };
export async function initDb() {
  if (web()) {
    const initSqlJs = (await import('sql.js')).default; const wasmUrl = (await import('sql.js/dist/sql-wasm.wasm?url')).default;
    const SQL = await initSqlJs({ locateFile: () => wasmUrl }); const saved = await idbGet();
    wdb = saved ? new SQL.Database(saved) : new SQL.Database(); await persist();
  } else {
    const ok = (await sqlite.checkConnectionsConsistency()).result && (await sqlite.isConnection('cafe', false)).result;
    conn = ok ? await sqlite.retrieveConnection('cafe', false) : await sqlite.createConnection('cafe', false, 'no-encryption', 1, false);
    await conn.open();
  }
  await ddl(SCHEMA_V1);                                          // CREATE IF NOT EXISTS: روی دیتابیس نسخه 1.0.0 هیچ تغییری نمی‌دهد
  await migrate();
}
/** نسخه‌ی ساختار دیتابیس؛ دیتابیس 1.0.0 مقدار meta ندارد ← 1 */
const schemaVersion = async () => Number((await q(`SELECT value FROM meta WHERE key='schema_version'`))[0]?.value ?? 1);
async function migrate() {
  const v = await schemaVersion();
  if (v > SCHEMA_VERSION) throw new Error('این اطلاعات توسط نسخه‌ی جدیدتری از برنامه ساخته شده است. برنامه را به‌روز کنید.');
  if (v < 2) {
    try { await safetyCopyV1(); } catch { /* کپی ایمن بهترین‌تلاش است؛ خود Migration اتمیک است */ }
    const m = await buildMigration1to2(q, Date.now());
    await ddl(m.ddl); await tx(m.data);                           // داده + ثبت نسخه در یک تراکنش: یا کامل اعمال می‌شود یا هیچ
  }
}
export const q = async (sql: string, p: any[] = []): Promise<any[]> => {
  if (!web()) return ((await conn.query(sql, p)).values ?? []) as any[];
  const st = wdb.prepare(sql); st.bind(p); const out: any[] = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out;
};
export const run = async (sql: string, p: any[] = []): Promise<number> => {
  if (!web()) return (await conn.run(sql, p)).changes?.lastId as number;
  wdb.run(sql, p); const id = wdb.exec('SELECT last_insert_rowid()')[0].values[0][0] as number; await persist(); return id;
};
/** دستورهای ساختاری (DDL) در یک تراکنش */
const ddl = async (sqls: string[]) => {
  const sql = sqls.join(';\n') + ';';
  if (!web()) { await conn.execute(sql, true); return; }
  wdb.exec('BEGIN'); try { wdb.exec(sql); wdb.exec('COMMIT'); } catch (e) { wdb.exec('ROLLBACK'); throw e; }
  await persist();
};
export const tx = async (set: { statement: string; values?: any[] }[]) => {
  if (!web()) { await conn.executeSet(set.map(s => ({ statement: s.statement, values: s.values ?? [] })), true); return; }
  wdb.exec('BEGIN'); try { for (const s of set) wdb.run(s.statement, s.values ?? []); wdb.exec('COMMIT'); } catch (e) { wdb.exec('ROLLBACK'); throw e; }
  await persist();
};

// ---- پشتیبان‌گیری (قالب نسخه 2؛ قالب نسخه 1 هنگام بازیابی شناسایی و تبدیل می‌شود) ----
export const readAllTables = async (): Promise<Tables> => { const t: Tables = {}; for (const x of TABLES) t[x.name] = await q(`SELECT * FROM ${x.name} ORDER BY id`); return t; };
/** نسخه‌ی ایمن از وضعیت فعلی در حافظه‌ی خصوصی برنامه (قبل از Migration/بازیابی). روی وب (فقط توسعه) انجام نمی‌شود */
async function safetyCopy(label: string) {
  if (web()) return;
  const tables = await readAllTables();
  await Filesystem.writeFile({ path: `safety/${label}-${Date.now()}.json`, data: buildBackupJson(tables), directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
}
/** نسخه‌ی ایمن قبل از Migration، به همان قالب JSON نسخه 1 (قابل بازیابی در همین برنامه) */
async function safetyCopyV1() {
  if (web()) return; const tables: any = {};
  for (const t of ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items', 'expenses']) tables[t] = await q(`SELECT * FROM ${t}`);
  await Filesystem.writeFile({ path: `safety/pre-migration-v1-${Date.now()}.json`, data: JSON.stringify({ app: 'cafe-manager', version: 1, exportedAt: new Date().toISOString(), tables }), directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
}
export type BackupFormat = 'json' | 'xlsx';
export async function exportBackup(format: BackupFormat = 'json') {
  const tables = await readAllTables(); const now = new Date(); const name = `cafe-backup-${now.toISOString().slice(0, 10)}.${format}`;
  if (web()) {
    const blob = format === 'json' ? new Blob([buildBackupJson(tables, now)]) : new Blob([await buildBackupXlsx(tables, now)]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return;
  }
  const f = format === 'json'
    ? await Filesystem.writeFile({ path: name, data: buildBackupJson(tables, now), directory: Directory.Cache, encoding: Encoding.UTF8 })
    : await Filesystem.writeFile({ path: name, data: await buildBackupXlsx(tables, now, 'base64'), directory: Directory.Cache });
  await Share.share({ title: name, url: f.uri });
}
/** خواندن و اعتبارسنجی فایل (JSON یا Excel، نسخه 1 یا 2) بدون هیچ تغییری در دیتابیس */
export async function readBackupFile(file: File) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.length > 1 && buf[0] === 0x50 && buf[1] === 0x4b) return parseBackupXlsx(buf);          // «PK» = zip = xlsx
  return parseBackupJson(new TextDecoder('utf-8').decode(buf));
}
/** جایگزینی کامل اطلاعات با جدول‌های اعتبارسنجی‌شده؛ اتمیک: در صورت هر خطا همه‌چیز به حالت قبل برمی‌گردد */
export async function restoreTables(tables: Tables) {
  if (!web()) { try { await safetyCopy('pre-restore'); } catch (e: any) { throw new Error('ساخت نسخه‌ی ایمن از اطلاعات فعلی ممکن نشد؛ بازیابی انجام نشد'); } }
  const set: Stmt[] = [];
  for (const t of [...TABLES].reverse()) set.push({ statement: `DELETE FROM ${t.name}` });
  for (const t of TABLES) for (const r of tables[t.name]) set.push(insertStmt(t.name, r));
  await tx(set);
}
export const counts = (t: Tables) => Object.fromEntries(TABLES.map(x => [x.name, t[x.name].length]));

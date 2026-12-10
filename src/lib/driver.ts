// درایور SQLite: روی اندروید پلاگین Capacitor، روی وب (فقط توسعه) sql.js + IndexedDB. تنها فایلی که به موتور دیتابیس وصل است.
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
export interface Stmt { statement: string; values?: any[]; }
const sqlite = new SQLiteConnection(CapacitorSQLite); let conn: SQLiteDBConnection;
const web = () => Capacitor.getPlatform() === 'web';
let wdb: any;
const idb = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('cafe', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbGet = async () => { const db = await idb(); return new Promise<Uint8Array | undefined>((res, rej) => { const r = db.transaction('kv').objectStore('kv').get('db'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
const idbSet = async (v: Uint8Array) => { const db = await idb(); return new Promise<void>((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'db'); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };
const persist = async () => { if (web()) await idbSet(wdb.export()); };

export async function openDriver() {
  if (web()) {
    const initSqlJs = (await import('sql.js')).default; const wasmUrl = (await import('sql.js/dist/sql-wasm.wasm?url')).default;
    const SQL = await initSqlJs({ locateFile: () => wasmUrl }); const saved = await idbGet();
    wdb = saved ? new SQL.Database(saved) : new SQL.Database(); await persist();
  } else {
    // همان اتصال و نام دیتابیس نسخه‌های قبلی ('cafe')؛ تغییر نکرده تا اطلاعات کاربر در همان فایل بماند
    const ok = (await sqlite.checkConnectionsConsistency()).result && (await sqlite.isConnection('cafe', false)).result;
    conn = ok ? await sqlite.retrieveConnection('cafe', false) : await sqlite.createConnection('cafe', false, 'no-encryption', 1, false);
    await conn.open();
  }
}
export const query = async (sql: string, p: any[] = []): Promise<any[]> => {
  if (!web()) return ((await conn.query(sql, p)).values ?? []) as any[];
  const st = wdb.prepare(sql); st.bind(p); const out: any[] = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out;
};
export const runOne = async (sql: string, p: any[] = []): Promise<number> => {
  if (!web()) return (await conn.run(sql, p)).changes?.lastId as number;
  wdb.run(sql, p); const id = wdb.exec('SELECT last_insert_rowid()')[0].values[0][0] as number; await persist(); return id;
};
/** دستورهای ساختاری (DDL) در یک تراکنش */
export const execDdl = async (sqls: string[]) => {
  const sql = sqls.join(';\n') + ';';
  if (!web()) { await conn.execute(sql, true); return; }
  wdb.exec('BEGIN'); try { wdb.exec(sql); wdb.exec('COMMIT'); } catch (e) { wdb.exec('ROLLBACK'); throw e; }
  await persist();
};
/** مجموعه‌ای از دستورها در یک تراکنش اتمیک (یا همه، یا هیچ) */
export const execSet = async (set: Stmt[]) => {
  if (!web()) { await conn.executeSet(set.map(s => ({ statement: s.statement, values: s.values ?? [] })), true); return; }
  wdb.exec('BEGIN'); try { for (const s of set) wdb.run(s.statement, s.values ?? []); wdb.exec('COMMIT'); } catch (e) { wdb.exec('ROLLBACK'); throw e; }
  await persist();
};

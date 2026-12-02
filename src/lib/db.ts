import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
const sqlite = new SQLiteConnection(CapacitorSQLite); let conn: SQLiteDBConnection;
const web = () => Capacitor.getPlatform() === 'web';
const SCHEMA = `
CREATE TABLE IF NOT EXISTS ingredients(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,price INTEGER NOT NULL,qty REAL NOT NULL,unit TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,sell_price INTEGER NOT NULL,cost_override INTEGER,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS recipe_items(id INTEGER PRIMARY KEY AUTOINCREMENT,product_id INTEGER NOT NULL,ingredient_id INTEGER NOT NULL,qty REAL NOT NULL,unit TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY AUTOINCREMENT,date TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL,product_id INTEGER,product_name TEXT NOT NULL,sell_price INTEGER NOT NULL,unit_cost INTEGER NOT NULL,qty INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY AUTOINCREMENT,date TEXT NOT NULL,title TEXT,amount INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ix_si ON sale_items(sale_id);`;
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
    wdb = saved ? new SQL.Database(saved) : new SQL.Database(); wdb.exec(SCHEMA); await persist(); return;
  }
  const ok = (await sqlite.checkConnectionsConsistency()).result && (await sqlite.isConnection('cafe', false)).result;
  conn = ok ? await sqlite.retrieveConnection('cafe', false) : await sqlite.createConnection('cafe', false, 'no-encryption', 1, false);
  await conn.open(); await conn.execute(SCHEMA);
}
export const q = async (sql: string, p: any[] = []): Promise<any[]> => {
  if (!web()) return ((await conn.query(sql, p)).values ?? []) as any[];
  const st = wdb.prepare(sql); st.bind(p); const out: any[] = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out;
};
export const run = async (sql: string, p: any[] = []): Promise<number> => {
  if (!web()) return (await conn.run(sql, p)).changes?.lastId as number;
  wdb.run(sql, p); const id = wdb.exec('SELECT last_insert_rowid()')[0].values[0][0] as number; await persist(); return id;
};
export const tx = async (set: { statement: string; values?: any[] }[]) => {
  if (!web()) { await conn.executeSet(set, true); return; }
  wdb.exec('BEGIN'); try { for (const s of set) wdb.run(s.statement, s.values ?? []); wdb.exec('COMMIT'); } catch (e) { wdb.exec('ROLLBACK'); throw e; }
  await persist();
};

// ---- پشتیبان‌گیری (نسخه ۱): {app, version, exportedAt, tables:{name:[rows]}} ----
const TABLES = ['ingredients', 'products', 'recipe_items', 'sales', 'sale_items', 'expenses'];
export async function exportBackup() {
  const tables: any = {}; for (const t of TABLES) tables[t] = await q(`SELECT * FROM ${t}`);
  const json = JSON.stringify({ app: 'cafe-manager', version: 1, exportedAt: new Date().toISOString(), tables });
  const name = `cafe-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (web()) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json])); a.download = name; a.click(); return; }
  const f = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, url: f.uri });
}
export async function importBackup(text: string) {
  const d = JSON.parse(text);
  if (d.app !== 'cafe-manager' || d.version !== 1 || !d.tables) throw new Error('فایل پشتیبان معتبر نیست');
  const set: { statement: string; values?: any[] }[] = [];
  for (const t of [...TABLES].reverse()) {
    set.push({
      statement: `DELETE FROM ${t}`,
      values: []
    });
  }
  for (const t of TABLES) for (const r of d.tables[t] ?? []) {
    const cols = Object.keys(r); if (cols.some(c => !/^[a-z_]+$/.test(c))) throw new Error('ستون نامعتبر');
    set.push({ statement: `INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`, values: cols.map(c => r[c]) });
  }
  await tx(set);
}

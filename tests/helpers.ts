// دیتابیس واقعی SQLite (node:sqlite) با همان رابط q/ddl/tx که db.ts دارد؛ برای تست Migration و بازیابی
export async function openDb(file = ':memory:') {
  const { DatabaseSync } = await import('node:sqlite'); const db = new DatabaseSync(file);
  const q = async (sql: string, p: any[] = []) => db.prepare(sql).all(...p).map((r: any) => ({ ...r })) as any[];
  const ddl = async (sqls: string[]) => { db.exec('BEGIN'); try { db.exec(sqls.join(';\n') + ';'); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const tx = async (set: { statement: string; values?: any[] }[]) => { db.exec('BEGIN'); try { for (const s of set) db.prepare(s.statement).run(...(s.values ?? [])); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return { db, q, ddl, tx };
}
export const hasSqlite = async () => { try { await import('node:sqlite'); return true; } catch { return false; } };

import { SCHEMA_V1 } from '../src/lib/schema'; import { buildMigration1to2, buildMigration2to3, UNIQUE_HISTORY_INDEX, snapshot, verifyMigration } from '../src/lib/migrate';
type Db = Awaited<ReturnType<typeof openDb>>;
/** همان کاری که initDb قبل از Migration می‌کند: ساخت جدول‌های ناموجود (IF NOT EXISTS) */
export const ensureV1 = (d: Db) => d.ddl(SCHEMA_V1);
export async function upgradeTo2(d: Db, now = 0) { await ensureV1(d); const m = await buildMigration1to2(d.q, now); await d.ddl(m.ddl); await d.tx(m.data); }
export async function upgradeTo3(d: Db) {
  const before = await snapshot(d.q); const m = await buildMigration2to3(d.q); await d.ddl(m.ddl); await d.tx(m.data); await d.ddl([UNIQUE_HISTORY_INDEX]);
  const problems = verifyMigration(before, await snapshot(d.q)); if (problems.length) throw new Error('integrity: ' + problems.join(','));
}
export async function upgradeAll(d: Db, now = 0) { await upgradeTo2(d, now); await upgradeTo3(d); }
export async function freshV3() { const d = await openDb(); await ensureV1(d); await upgradeAll(d); return d; }

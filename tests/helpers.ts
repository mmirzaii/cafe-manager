// دیتابیس واقعی SQLite (node:sqlite) با همان رابط q/ddl/tx که db.ts دارد؛ برای تست Migration و بازیابی
export async function openDb() {
  const { DatabaseSync } = await import('node:sqlite'); const db = new DatabaseSync(':memory:');
  const q = async (sql: string, p: any[] = []) => db.prepare(sql).all(...p).map((r: any) => ({ ...r })) as any[];
  const ddl = async (sqls: string[]) => { db.exec('BEGIN'); try { db.exec(sqls.join(';\n') + ';'); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const tx = async (set: { statement: string; values?: any[] }[]) => { db.exec('BEGIN'); try { for (const s of set) db.prepare(s.statement).run(...(s.values ?? [])); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return { db, q, ddl, tx };
}
export const hasSqlite = async () => { try { await import('node:sqlite'); return true; } catch { return false; } };

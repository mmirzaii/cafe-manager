// درایور تست مرورگر: به‌جای پلاگین SQLite اندروید، دستورها را به سرور تست (node:sqlite واقعی) می‌فرستد
export interface Stmt { statement: string; values?: any[]; }
const post = async (path: string, body: any = {}) => { const r = await fetch('/api' + path, { method: 'POST', body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
export const openDriver = async () => { await post('/open'); };
export const query = async (sql: string, p: any[] = []): Promise<any[]> => (await post('/query', { sql, p })).rows;
export const runOne = async (sql: string, p: any[] = []): Promise<number> => (await post('/run', { sql, p })).id;
export const execDdl = async (sqls: string[]) => { await post('/ddl', { sql: sqls.join(';\n') + ';' }); };
export const execSet = async (set: Stmt[]) => { await post('/set', { set }); };

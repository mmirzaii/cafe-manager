// سرور تست رابط: فایل‌های ایستا + API دیتابیس روی node:sqlite
import { createServer } from 'node:http'; import { readFileSync, existsSync, writeFileSync } from 'node:fs'; import { join, extname } from 'node:path';
import { openDb } from '../helpers'; import { build110 } from '../fixtures/db110';
const OUT = process.env.UI_OUT!, PORT = +(process.env.UI_PORT || 4173);
let db: Awaited<ReturnType<typeof openDb>>; const captured: any = { delivered: [], safety: [] };
const MIME: any = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const body = (req: any) => new Promise<Buffer>(res => { const c: Buffer[] = []; req.on('data', (d: Buffer) => c.push(d)); req.on('end', () => res(Buffer.concat(c))); });
createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://x'); const send = (code: number, data: any, type = 'application/json') => { res.writeHead(code, { 'content-type': type }); res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };
  try {
    if (url.pathname.startsWith('/api/')) {
      const b = await body(req); const j = () => JSON.parse(b.toString() || '{}');
      if (url.pathname === '/api/reset') { db = url.searchParams.get('seed') === '110' ? await build110() : await openDb();
        const sl = url.searchParams.get('lang'), sc = url.searchParams.get('cal'); if (sl && sc) { await db.ddl(['CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)']); await db.tx([{ statement: 'INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)', values: ['setting.lang', sl] }, { statement: 'INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)', values: ['setting.calendar', sc] }]); }
        /* کاربری که از قبل تنظیم ذخیره کرده */ captured.delivered = []; captured.safety = []; return send(200, { ok: true }); }
      if (url.pathname === '/api/captured') return send(200, { delivered: captured.delivered.map((d: any) => ({ name: d.name, size: d.size })), safety: captured.safety.map((s: any) => ({ path: s.path, size: s.size })) });
      if (url.pathname === '/api/lastfile') { const ix = url.searchParams.get('i'); const d = ix !== null ? captured.delivered[+ix] : captured.delivered.at(-1); writeFileSync(join(OUT, 'last-' + d.name), d.data); return send(200, { path: join(OUT, 'last-' + d.name) }); }
      if (url.pathname === '/api/safety') { const x = j(); captured.safety.push({ path: x.path, size: x.text.length, text: x.text }); return send(200, {}); }
      if (url.pathname === '/api/deliver') { captured.delivered.push({ name: url.searchParams.get('name'), size: b.length, data: b }); return send(200, {}); }
      if (url.pathname === '/api/open') return send(200, {});
      if (url.pathname === '/api/query') { const x = j(); return send(200, { rows: await db.q(x.sql, x.p) }); }
      if (url.pathname === '/api/run') { const x = j(); const r: any = db.db.prepare(x.sql).run(...(x.p ?? [])); return send(200, { id: Number(r.lastInsertRowid) }); }
      if (url.pathname === '/api/ddl') { await db.ddl([j().sql.replace(/;\s*$/, '')]); return send(200, {}); }
      if (url.pathname === '/api/set') { await db.tx(j().set); return send(200, {}); }
      return send(404, { error: 'unknown api' });
    }
    const f = join(OUT, url.pathname === '/' ? 'index.html' : url.pathname.slice(1)); if (!existsSync(f)) return send(404, 'not found', 'text/plain');
    send(200, readFileSync(f), MIME[extname(f)] ?? 'application/octet-stream');
  } catch (e: any) { send(500, { error: String(e?.message ?? e) }); }
}).listen(PORT, () => console.log('ui-server-ready'));

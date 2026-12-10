// ساخت بسته‌ی تست رابط: برنامه‌ی واقعی (src) با درایور/پلتفرم/آیکون/نمودارِ جایگزین + CSS تولیدشده با کامپایلر Tailwind
import { build } from 'esbuild'; import { mkdirSync, rmSync, copyFileSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = resolve('.'), OUT = resolve(process.env.UI_OUT ?? 'tests/ui/.out'); rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT + '/fonts', { recursive: true });
const swap = { name: 'swap', setup(b) {
  b.onResolve({ filter: /(^|\/)driver$/ }, () => ({ path: resolve('tests/ui/driver.ts') })); b.onResolve({ filter: /(^|\/)platform$/ }, () => ({ path: resolve('tests/ui/platform.ts') }));
  b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: resolve('tests/ui/stubs-lucide.tsx') })); b.onResolve({ filter: /^recharts$/ }, () => ({ path: resolve('tests/ui/stubs-recharts.tsx') }));
  b.onResolve({ filter: /\.css$/ }, () => ({ path: 'css', namespace: 'empty' })); b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '', loader: 'js' })); } };
await build({ entryPoints: ['src/main.tsx'], bundle: true, outfile: OUT + '/app.js', jsx: 'automatic', plugins: [swap], logLevel: 'error', define: { 'process.env.NODE_ENV': '"development"' }, nodePaths: [ROOT + '/node_modules'] });
await build({ entryPoints: ['tests/ui/server.ts'], bundle: true, platform: 'node', format: 'esm', outfile: OUT + '/server.mjs', external: ['node:*'], logLevel: 'error', banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
// ---- CSS: کامپایلر Tailwind (نسخه‌ی موجود در محیط تست) با همان tailwind.config.js و لایه‌های src/index.css ----
const tw = await import(pathToFileURL(ROOT + '/node_modules/tailwindcss/dist/lib.mjs').href).catch(() => import('tailwindcss'));
const idx = readFileSync('src/index.css', 'utf8').replace(/@tailwind \w+;\s*/g, '');
const css = `@import "tailwindcss";\n@config "./tailwind.config.js";\n` + idx.replace(/url\(\.\/fonts\//g, 'url(/fonts/');
const pkg = ROOT + '/node_modules/tailwindcss';
const compiler = await tw.compile(css, { base: ROOT,
  loadStylesheet: async (id, base) => { const p = id === 'tailwindcss' ? pkg + '/index.css' : id.startsWith('tailwindcss/') ? pkg + '/' + id.slice(12) + (id.endsWith('.css') ? '' : '.css') : resolve(base, id); return { content: readFileSync(p, 'utf8'), base: resolve(p, '..'), path: p }; },
  loadModule: async (id, base) => ({ module: (await import(pathToFileURL(resolve(base, id)).href)).default, base, path: resolve(base, id) }) });
const files = []; const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(tsx?|html)$/.test(f) && files.push(p); }); walk('src'); files.push('index.html');
const cand = new Set(); for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/[^\s"'`<>{};,=]+/g)) cand.add(m[0].replace(/^[(\[]+|[)\]]+$/g, '') || m[0]);
writeFileSync(OUT + '/app.css', compiler.build([...cand]));
for (const f of readdirSync('src/fonts')) if (/\.woff2?$/.test(f)) copyFileSync('src/fonts/' + f, OUT + '/fonts/' + f);
writeFileSync(OUT + '/index.html', `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/><link rel="stylesheet" href="/app.css"/></head><body><div id="root"></div><script src="/app.js"></script></body></html>`);
console.log('ui-build-ok');

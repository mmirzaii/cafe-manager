// اجرای تست‌ها: tests/*.test.ts با esbuild بسته‌بندی و با node --test اجرا می‌شوند (نیازی به vitest نیست)
import { build } from 'esbuild'; import { readdirSync, mkdirSync, rmSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
import { join, relative } from 'node:path';
const out = '.test-build'; rmSync(out, { recursive: true, force: true }); mkdirSync(out);
const files = readdirSync('tests').filter(f => f.endsWith('.test.ts')).map(f => join('tests', f));
await build({ entryPoints: files, outdir: out, bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' },
  external: ['node:*'], nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), logLevel: 'error',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } });
const r = spawnSync(process.execPath, ['--test', '--no-warnings', '--test-reporter=spec', ...files.map(f => join(out, relative('tests', f).replace(/\.ts$/, '.mjs')))], { stdio: 'inherit' });
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);

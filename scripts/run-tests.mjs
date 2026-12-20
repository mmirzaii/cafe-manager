import { build } from 'esbuild';
import { readdirSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, basename } from 'node:path';

const out = '.test-build';

rmSync(out, { recursive: true, force: true });
mkdirSync(out);

const files = readdirSync('tests')
  .filter(f => f.endsWith('.test.ts'))
  .map(f => join('tests', f));

await build({
  entryPoints: files,
  outdir: out,
  bundle: true,
  platform: 'node',
  format: 'esm',
  outExtension: { '.js': '.mjs' },
  external: ['node:*'],
  nodePaths: (process.env.NODE_PATH || '')
    .split(process.platform === 'win32' ? ';' : ':')
    .filter(Boolean),
  logLevel: 'error',
  sourcemap: 'inline',
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);"
  }
});

const testFiles = files.map(f =>
  join(out, basename(f).replace(/\.ts$/, '.mjs'))
);

const r = spawnSync(
  process.execPath,
  ['--enable-source-maps', '--test', '--no-warnings', '--test-reporter=spec', ...testFiles],
  { stdio: 'inherit' }
);

rmSync(out, { recursive: true, force: true });
process.exit(r.status ?? 1);

import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { APP_VERSION } from '../src/lib/version';
test('نسخه در package.json، version.ts و build.gradle یکی است و versionCode افزایش یافته', () => {
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).version, APP_VERSION);
  const g = readFileSync('android/app/build.gradle', 'utf8');
  assert.match(g, new RegExp(`versionName "${APP_VERSION.replace(/\./g, '\\.')}"`));
  assert.ok(+/versionCode (\d+)/.exec(g)![1] >= 3);
  assert.match(g, /applicationId "com\.mycafe\.manager"/);     // تغییر نکرده: لازمه‌ی نصب روی نسخه‌ی قبلی
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).dependencies.jszip.startsWith('^3'), true);
});

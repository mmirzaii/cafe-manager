// اجرای تست‌ها در چند منطقه‌ی زمانی (روز کسب‌وکار و مرزهای نیمه‌شب نباید به منطقه‌ی زمانی دستگاه وابسته باشند)
import { spawnSync } from 'node:child_process';
let bad = 0;
for (const tz of ['Asia/Tehran', 'America/Los_Angeles', 'Pacific/Auckland', 'UTC']) {
  console.log(`\n=== TZ=${tz} ===`); const r = spawnSync(process.execPath, ['scripts/run-tests.mjs'], { stdio: 'inherit', env: { ...process.env, TZ: tz } }); if (r.status) bad++;
}
process.exit(bad ? 1 : 0);

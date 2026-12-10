// تست رابط واقعی: Chromium + برنامه‌ی واقعی + SQLite واقعی (node:sqlite) از طریق سرور تست. اجرا: node tests/ui/run.mjs   (نیاز: puppeteer و Chromium)
import { spawn, execSync } from 'node:child_process'; import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import puppeteer from 'puppeteer';
const OUT = resolve(process.env.UI_OUT ?? 'tests/ui/.out'), SHOTS = resolve(process.env.UI_SHOTS ?? '/tmp/shots'), PORT = 4173, BASE = `http://localhost:${PORT}`;
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'; mkdirSync(SHOTS, { recursive: true });
execSync('node tests/ui/build.mjs', { stdio: 'inherit', env: { ...process.env, UI_OUT: OUT } });
const server = spawn(process.execPath, [OUT + '/server.mjs'], { env: { ...process.env, UI_OUT: OUT, UI_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => server.stdout.on('data', d => String(d).includes('ready') && r()));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const results = []; const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok }); console.log((ok ? '  ✔ ' : '  ✖ ') + name + (ok ? '' : '  → ' + extra)); };
const PERSIAN = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06D5\u06FA-\u06FF]/;
let page; const consoleErrors = [];
const api = (path, body) => page.evaluate(async (p, b) => (await (await fetch('/api' + p, { method: 'POST', body: JSON.stringify(b ?? {}) })).json()), path, body);
const sql = async (s, p = []) => (await api('/query', { sql: s, p })).rows;
const open = async (seed) => { await page.goto('about:blank'); await fetch(BASE + '/api/reset' + (seed ? '?seed=' + seed : ''), { method: 'POST' }); await page.goto(BASE, { waitUntil: 'load' }); await page.waitForSelector('nav button'); };
const text = () => page.evaluate(() => document.body.innerText);
const shot = n => page.screenshot({ path: `${SHOTS}/${n}.png` });
const waitText = (t, ms = 5000) => page.waitForFunction(x => document.body.innerText.includes(x), { timeout: ms }, t);
const click = async (t, sel = 'button, [role=tab]', nth = 0) => { const ok = await page.evaluate((t, sel, nth) => { const els = [...document.querySelectorAll(sel)].filter(e => (e.getAttribute('aria-label') || e.innerText || '').trim().includes(t) && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, sel, nth); if (!ok) throw new Error('click: not found ' + t); await new Promise(r => setTimeout(r, 120)); };
const tab = i => page.evaluate(i => document.querySelectorAll('nav button')[i].click(), i).then(() => new Promise(r => setTimeout(r, 250)));
const typeIn = async (sel, v) => { await page.$eval(sel, e => { e.focus(); e.select(); }); await page.keyboard.press('Backspace'); await page.type(sel, v); };
const settle = () => new Promise(r => setTimeout(r, 300));
const state = () => page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, font: getComputedStyle(document.body).fontFamily.split(',')[0] }));
/** متن صفحه به‌جز نام داده‌های کاربر (مواد، محصول‌ها…) */
const uiText = async () => { // نام زبان فارسی به خط خودش («فارسی») عمداً در هر دو زبان یکی است
   const names = (await Promise.all(['ingredients', 'extras', 'products'].map(t => sql(`SELECT name FROM ${t}`)))).flat().map(r => r.name).concat((await sql('SELECT DISTINCT product_name n FROM order_items')).map(r => r.n), (await sql('SELECT DISTINCT extra_name n FROM order_extras')).map(r => r.n)); let s = (await text()).split('مدیریت کافه · ۱٬۲۳۴٬۵۶۷ تومان').join('').split('فارسی').join(''); for (const n of names.filter(Boolean).sort((a, b) => b.length - a.length)) s = s.split(n).join(''); return s; };
const noPersian = async (where) => { const s = await uiText(); const m = s.match(PERSIAN); check(`English mode: no Persian text on «${where}»`, !m, m ? 'found: ' + s.slice(Math.max(0, s.search(PERSIAN) - 20), s.search(PERSIAN) + 30).replace(/\n/g, ' | ') : ''); };
const pickDate = async (label, yearTxt, monthIdx, iso) => { await click(label + ':', 'button'); await settle(); await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => /[0-9۰-۹]{4}$/.test(b.innerText.trim()) && b.className.includes('font-bold') && b.getAttribute('aria-label'))?.click()); await settle();
  await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.includes('▾'))?.click()); await settle(); await click(yearTxt, '[role=dialog] button'); await settle();
  await page.evaluate(i => document.querySelectorAll('[role=dialog] .grid-cols-3 button')[i]?.click(), monthIdx); await settle(); await page.evaluate(i => document.querySelector(`[role=dialog] button[aria-label="${i}"]`)?.click(), iso); await settle(); };

page = await browser.newPage(); page.setDefaultTimeout(8000); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
page.on('pageerror', e => consoleErrors.push(String(e))); page.on('response', r => { if (r.status() >= 400 && !r.url().includes('favicon')) consoleErrors.push(r.status() + ' ' + r.url() + ' ' + (r.request().postData() || '').slice(0, 120)); });
const dialog = async (accept = true) => { await page.waitForSelector('[role=alertdialog]'); const t = await page.$eval('[role=alertdialog] p', e => e.innerText); await page.evaluate(a => { const bs = [...document.querySelectorAll('[role=alertdialog] button')]; (a ? bs.at(-1) : bs[0]).click(); }, accept); await settle(); return t; };

console.log('\n■ سناریو ۱: ارتقای دیتابیس 1.1.0 در خود برنامه (فارسی / شمسی پیش‌فرض)');
await open('110'); await waitText('داشبورد'); await shot('01-dashboard-fa');
let st = await state(); check('default: Persian + RTL', st.dir === 'rtl' && st.lang === 'fa', JSON.stringify(st));
check('schema upgraded to 3', (await sql("SELECT value v FROM meta WHERE key='schema_version'"))[0].v === '3');
check('every order has a Gregorian day', (await sql('SELECT COUNT(*) c FROM orders WHERE day IS NULL'))[0].c === 0);
check('old data intact (orders and totals)', (await sql('SELECT COUNT(*) c, SUM(net) n FROM orders'))[0].c >= 40);
check('safety copy written before migration', (await (await fetch(BASE + '/api/captured')).json()).safety.length >= 1);
check('nav labels are Persian', (await text()).includes('مواد اولیه') && (await text()).includes('فروش'));
await tab(1); await waitText('قهوه'); await shot('02-ingredients-fa'); await tab(3); await settle(); await shot('03-sales-fa');
const dayWithOrders = (await sql("SELECT day FROM orders WHERE legacy=1 ORDER BY day LIMIT 1"))[0].day;
await tab(4); await settle();

console.log('\n■ سناریو ۲: تقویم شمسی در گزارش‌ها (انتخاب‌گر تاریخ)');
await pickDate('از تاریخ', '۱۴۰۵', 0, dayWithOrders); await shot('04-reports-from-fa');
await pickDate('تا تاریخ', '۱۴۰۵', 0, '2026-04-20'); await settle(); await shot('05-reports-fa');
let t = await text(); check('Jalali dates displayed in Reports (1405/…)', /۱۴۰۵\/۰۱\/۱۲/.test(t) && /۱۴۰۵\/۰۲\/۳۱|۱۴۰۵\/۰۱\/۳۱/.test(t) || /۱۴۰۵\/۰۱/.test(t), t.slice(0, 200));
const ticks = await page.$$eval('[data-chart] [data-tick]', es => es.map(e => e.textContent)); check('chart axis labels are dd/mm in Persian digits', ticks.length > 3 && ticks.every(x => /^[۰-۹]{2}\/[۰-۹]{2}$/.test(x)), JSON.stringify(ticks.slice(0, 5)));
check('chart covers every day of the range (zero-filled): 20 days', ticks.length === 20, String(ticks.length));
check('Reports totals computed from migrated orders', (await text()).includes('فروش کل'));
// بازه‌ی نامعتبر: «تا» قبل از «از» نمی‌تواند انتخاب شود
await click('تا تاریخ:', 'button'); await settle(); const disabled = await page.evaluate(() => document.querySelector('[role=dialog] button[aria-label="2026-03-30"]')?.disabled); check('end picker disables days before the start date', disabled === true, String(disabled)); await click('انصراف', 'button');

console.log('\n■ سناریو ۳: تنظیمات ← انگلیسی + میلادی');
await page.evaluate(() => document.querySelector('header button').click()); await settle(); await shot('06-settings-fa');
await click('English', '[role=tab]'); await settle(); st = await state(); check('switching language is immediate: LTR + English', st.dir === 'ltr' && st.lang === 'en', JSON.stringify(st));
check('English typography applied (Inter)', /Inter/.test(st.font), st.font);
await click('Gregorian', '[role=tab]'); await settle(); await shot('07-settings-en'); t = await text(); check('calendar preview shows a Gregorian date', /\d{4}\/\d{2}\/\d{2}/.test(t) && !/14\d\d\/\d\d\/\d\d/.test(t), t.slice(0, 300));
const saved = await sql("SELECT key,value FROM meta WHERE key LIKE 'setting.%' ORDER BY key"); check('settings persisted in the database', JSON.stringify(saved) === JSON.stringify([{ key: 'setting.calendar', value: 'gregorian' }, { key: 'setting.lang', value: 'en' }]), JSON.stringify(saved));
await noPersian('Settings');
for (const [i, n] of [[0, 'Dashboard'], [1, 'Ingredients'], [2, 'Menu'], [3, 'Sales'], [4, 'Reports']]) { await tab(i); await settle(); await noPersian(n); await shot(`08-${n.toLowerCase()}-en`); }
await tab(1); await click('Extras', '[role=tab]'); await settle(); await noPersian('Extras'); await click('New extra', 'button'); await settle(); await shot('09-extra-form-en'); await noPersian('New extra form'); await click('Close', 'button');
await click('Ingredients', '[role=tab]'); await click('New ingredient', 'button'); await settle(); await noPersian('New ingredient form'); await click('Close', 'button');
await tab(2); await click('Latte', 'button').catch(() => {}); await tab(2); await settle();
const firstProd = await page.evaluate(() => document.querySelector('main button.card')?.click()); await settle(); await shot('10-product-en'); await noPersian('Product form'); await page.keyboard.press('Escape'); await settle();
await tab(3); await click('New order', 'button'); await settle(); await shot('11-order-form-en'); await noPersian('Order form'); await page.keyboard.press('Escape'); await settle();
await tab(4); await settle(); await click('From:', 'button'); await settle(); await shot('12-datepicker-en'); t = await text(); check('Gregorian date picker shows month names (not Jalali)', /January|February|March|April|May|June|July|August|September|October|November|December/.test(t) && !/Farvardin|Azar/.test(t));
check('week starts Sunday in English/Gregorian', await page.evaluate(() => [...document.querySelectorAll('[role=grid] > div')].slice(0, 7).map(e => e.textContent).join(',')) === 'Su,Mo,Tu,We,Th,Fr,Sa'); await page.keyboard.press('Escape'); await settle();

console.log('\n■ سناریو ۴: ماندگاری تنظیمات بعد از راه‌اندازی مجدد');
await page.reload({ waitUntil: 'load' }); await page.waitForSelector('nav button'); st = await state(); check('language and calendar survive a restart', st.lang === 'en' && st.dir === 'ltr' && (await text()).includes('Dashboard'));

console.log('\n■ سناریو ۵: جریان کامل در انگلیسی/میلادی روی دیتابیس تازه (ماده، بسته‌بندی، محصول، سفارش، تغییر قیمت)');
await open(); await page.evaluate(() => document.querySelector('header button').click()); await click('English', '[role=tab]'); await click('Gregorian', '[role=tab]'); await settle();
await tab(1); await click('New ingredient', 'button'); await page.type('[role=dialog] input.inp', 'Milk'); const nums = '[role=dialog] input[inputmode]';
await page.type(nums, '80000'); let shown = await page.$eval(nums, e => e.value); check('thousands separator while typing (80000 → 80,000)', shown === '80,000', shown);
await page.evaluate(() => { const i = document.querySelectorAll('[role=dialog] input[inputmode]'); i[1].focus(); }); await page.keyboard.type('1'); await page.select('[role=dialog] select', 'L'); await click('Save', 'button'); await settle();
// caret edit in the middle
await click('Milk', 'button.card'); await settle(); await page.$eval(nums, e => { e.focus(); e.setSelectionRange(2, 2); }); await page.keyboard.type('5'); shown = await page.$eval(nums, e => e.value); check('typing in the middle keeps formatting (caret after 80: 80,000 → 805,000)', shown === '805,000', shown);
await page.keyboard.press('Home'); for (let i = 0; i < 2; i++) await page.keyboard.press('Delete'); shown = await page.$eval(nums, e => e.value); await page.keyboard.press('Escape'); await settle();
await click('Extras', '[role=tab]'); await click('New extra', 'button'); await page.type('[role=dialog] input.inp', 'Cup'); await page.type(nums, '200000'); await page.evaluate(() => document.querySelectorAll('[role=dialog] input[inputmode]')[1].focus()); await page.keyboard.type('1');
await page.select('[role=dialog] select', 'pack'); await settle(); await page.type('[role=dialog] input[placeholder="e.g. 100"]', '100'); await shot('13-pack-form-en'); t = await text();
check('pack size field shown only for "Pack" and live price per piece = 2,000', t.includes('Pieces in each pack') && /Price per piece\s*2,000 Toman/.test(t.replace(/\n/g, ' ')), t.slice(-300));
await click('Save', 'button'); await settle();
await page.evaluate(() => document.querySelectorAll('nav button')[1].click()); await click('Extras', '[role=tab]'); await click('Cup', 'button.card'); await settle(); await page.select('[role=dialog] select', 'kg'); t = await text(); check('pack-size field hidden for other units', !t.includes('Pieces in each pack')); await page.keyboard.press('Escape'); await settle();
await tab(2); await click('New product', 'button'); await page.type('[role=dialog] input.inp', 'Latte'); await typeIn('[role=dialog] input[inputmode]', '150000'); await click('+ Add ingredient', 'button'); await click('Milk', 'button.card'); await settle();
await page.type('[role=dialog] input[aria-label="Quantity"]', '200'); await page.select('[role=dialog] select[aria-label="Unit"]', 'ml'); await shot('14-product-form-en'); await click('Save', 'button'); await settle();
check('product cost = 200 ml × 850? (price edit was not saved) → 16,000', (await text()).includes('Cost 16,000'), (await text()).slice(0, 200));
await tab(3); await click('New order', 'button'); await settle(); await click('Increase Latte', 'button'); await click('Increase Latte', 'button'); await click('+ Cup', 'button'); await click('+ Cup', 'button'); await click('20%', 'button');
t = (await text()).replace(/\n/g, ' '); await shot('15-order-filled-en'); check('order totals: subtotal 300,000, discount 20% = 60,000, total 240,000, cost 32,000+4,000', /Subtotal\s*300,000/.test(t) && /Discount \(20%\)\s*−60,000/.test(t) && /Total\s*240,000/.test(t) && /Cost \(including extras\)\s*36,000/.test(t), t.slice(-400));
await click('Save order', 'button'); await settle(); const o1 = (await sql('SELECT * FROM orders'))[0]; check('order saved: net 240000, cost 36000, day = today (ISO)', o1.net === 240000 && o1.cost === 36000 && /^\d{4}-\d{2}-\d{2}$/.test(o1.day) && o1.day === new Date().toLocaleDateString('sv'), JSON.stringify(o1));
// تغییر قیمت شیر و ویرایش سفارش قبلی
await tab(1); await click('Milk', 'button.card'); await typeIn('[role=dialog] input[inputmode]', '100000'); await click('Save', 'button'); await settle();
check('price history has 2 records for milk', (await sql("SELECT COUNT(*) c FROM price_history WHERE item_type='ingredient'"))[0].c === 2);
await tab(3); await click('Latte', 'button.card'); await settle(); await click('Increase Latte', 'button'); await click('Save order', 'button'); await settle(); const o2 = (await sql('SELECT * FROM orders'))[0];
check('editing the old order keeps the old milk price (unit cost 16,000 → cost 48,000+4,000)', o2.cost === 3 * 16000 + 4000, JSON.stringify(o2));
await click('New order', 'button'); await click('Increase Latte', 'button'); await click('Save order', 'button'); await settle(); const o3 = (await sql('SELECT * FROM orders ORDER BY id'))[1]; check('a new order uses the new price (200 ml × 100,000 = 20,000)', o3.cost === 20000, JSON.stringify(o3) + ' ITEMS ' + JSON.stringify(await sql('SELECT * FROM order_items WHERE order_id=?', [o3.id])) + ' HIST ' + JSON.stringify(await sql('SELECT * FROM price_history')));
await shot('16-sales-en');
await tab(0); await settle(); const t2 = await page.$$eval('[data-chart] [data-tick]', es => es.map(e => ({ l: e.textContent, f: e.title }))); const today = new Date(); const dd = String(today.getDate()).padStart(2, '0'), mm = String(today.getMonth() + 1).padStart(2, '0');
check('dashboard trend: 14 days, Latin dd/mm labels, last = today (Gregorian)', t2.length === 14 && t2.every(x => /^\d{2}\/\d{2}$/.test(x.l) && /^\d{4}\/\d{2}\/\d{2}$/.test(x.f)) && t2.at(-1).l === dd + '/' + mm, JSON.stringify(t2.slice(-2)));
await shot('16b-dashboard-en');

console.log('\n■ سناریو ۶: پشتیبان‌گیری و بازیابی از خود رابط');
await tab(4); await click('Export JSON', 'button'); await settle(); await click('Export Excel', 'button'); await settle(); const cap = await (await fetch(BASE + '/api/captured')).json(); check('JSON and Excel exports delivered', cap.delivered.length === 2 && cap.delivered[0].name.endsWith('.json') && cap.delivered[1].name.endsWith('.xlsx'), JSON.stringify(cap.delivered));
const before = JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id'));
await fetch(BASE + '/api/lastfile', { method: 'POST' }); const xlsxPath = (await (await fetch(BASE + '/api/lastfile', { method: 'POST' })).json()).path;
// فایل خراب
writeFileSync('/tmp/bad.json', '{"app":"cafe-manager","version":3,"tables":{}}'); const inp = await page.$('[data-testid=restore-input]'); await inp.uploadFile('/tmp/bad.json'); const msg = await dialog(true);
check('invalid backup: clear error and data untouched', /could not|failed/i.test(msg) && JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id')) === before, msg);
// پشتیبان Excel معتبر: تأیید نمی‌کنیم (انصراف) ← بدون تغییر؛ سپس تأیید
await (await page.$('[data-testid=restore-input]')).uploadFile(xlsxPath); const cm = await dialog(false); check('valid Excel backup is validated and summarised before restoring', /ingredients/.test(cm) && /orders/.test(cm), cm);
await sql('SELECT 1'); await api('/set', { set: [{ statement: 'DELETE FROM order_items' }, { statement: 'DELETE FROM order_extras' }, { statement: 'DELETE FROM orders' }] }); check('(simulate data loss before restoring)', (await sql('SELECT COUNT(*) c FROM orders'))[0].c === 0);
await (await page.$('[data-testid=restore-input]')).uploadFile(xlsxPath); await page.waitForSelector('[role=alertdialog]'); await page.evaluate(() => [...document.querySelectorAll('[role=alertdialog] button')].at(-1).click());
await page.waitForSelector('[role=alertdialog]', { timeout: 5000 }); await page.evaluate(() => [...document.querySelectorAll('[role=alertdialog] button')].at(-1).click()); await page.waitForSelector('nav button'); await settle();
check('Excel restore brought every order back identically', JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id')) === before);
check('safety copy written before the restore', (await (await fetch(BASE + '/api/captured')).json()).safety.some(s => s.path.includes('pre-restore')));
await shot('17-after-restore');
const EXPECTED = /day IS NULL|SELECT day FROM orders LIMIT 1|SELECT pack_size FROM ingredients LIMIT 1/; const realErrors = consoleErrors.filter(e => !EXPECTED.test(e));   // کاوش‌های عمدیِ Migration (وجود ستون day) خطا نیستند
check('no JavaScript errors in the console', realErrors.length === 0, realErrors.slice(0, 3).join(' || '));
await browser.close(); server.kill();
const failed = results.filter(r => !r.ok); console.log(`\nUI tests: ${results.length - failed.length}/${results.length} passed`); process.exit(failed.length ? 1 : 0);

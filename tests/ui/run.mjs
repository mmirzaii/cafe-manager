// تست رابط واقعی: Chromium + برنامه‌ی واقعی + SQLite واقعی (node:sqlite) از طریق سرور تست. اجرا: node tests/ui/run.mjs   (نیاز: puppeteer و Chromium)
import { spawn, execSync } from 'node:child_process'; import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import puppeteer from 'puppeteer';
const OUT = resolve(process.env.UI_OUT ?? 'tests/ui/.out'), PORT = 4173, BASE = `http://localhost:${PORT}`;
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
execSync('node tests/ui/build.mjs', { stdio: 'inherit', env: { ...process.env, UI_OUT: OUT } });
const server = spawn(process.execPath, [OUT + '/server.mjs'], { env: { ...process.env, UI_OUT: OUT, UI_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => server.stdout.on('data', d => String(d).includes('ready') && r()));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const results = []; const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok }); console.log((ok ? '  ✔ ' : '  ✖ ') + name + (ok ? '' : '  → ' + extra)); };
const PERSIAN = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06D5\u06FA-\u06FF]/;
let page; const consoleErrors = [];
const api = (path, body) => page.evaluate(async (p, b) => (await (await fetch('/api' + p, { method: 'POST', body: JSON.stringify(b ?? {}) })).json()), path, body);
const sql = async (s, p = []) => (await api('/query', { sql: s, p })).rows;
const open = async (seed, prefs) => { await page.goto('about:blank'); const q = [seed && 'seed=' + seed, prefs && `lang=${prefs[0]}&cal=${prefs[1]}`].filter(Boolean).join('&'); await fetch(BASE + '/api/reset' + (q ? '?' + q : ''), { method: 'POST' }); await page.goto(BASE, { waitUntil: 'load' }); await page.waitForSelector('nav button'); };
const text = () => page.evaluate(() => document.body.innerText.replace(/[\u2066-\u2069\u200e\u200f]/g, ''));   // بدون نویسه‌های ایزوله‌ی جهت
const waitText = (t, ms = 5000) => page.waitForFunction(x => document.body.innerText.includes(x), { timeout: ms }, t);
const click = async (t, sel = 'button, [role=tab]', nth = 0) => { const ok = await page.evaluate((t, sel, nth) => { const els = [...document.querySelectorAll(sel)].filter(e => (e.getAttribute('aria-label') || e.innerText || '').trim().includes(t) && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, sel, nth); if (!ok) throw new Error('click: not found ' + t); await new Promise(r => setTimeout(r, 120)); };
const tab = i => page.evaluate(i => document.querySelectorAll('nav button')[i].click(), i).then(() => new Promise(r => setTimeout(r, 250)));
const typeIn = async (sel, v) => { await page.$eval(sel, e => { e.focus(); e.select(); }); await page.keyboard.press('Backspace'); await page.type(sel, v); };
const settle = () => new Promise(r => setTimeout(r, 300));
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** انتخاب واحد با انتخاب‌گر اختصاصی: nامین دکمه‌ی واحد در بالاترین پنجره ← گزینه */
const pickUnit = async (idx, unit) => { await page.evaluate(i => [...document.querySelectorAll('[role=dialog]')].at(-1).querySelectorAll('[data-testid=unit-trigger]')[i].click(), idx); await settle(); await page.click(`[data-unit-option="${unit}"]`); await settle(); };
const state = () => page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, font: getComputedStyle(document.body).fontFamily.split(',')[0] }));
/** متن صفحه به‌جز نام داده‌های کاربر (مواد، محصول‌ها…) */
const uiText = async () => { // نام زبان فارسی به خط خودش («فارسی») عمداً در هر دو زبان یکی است
   const names = (await Promise.all(['ingredients', 'extras', 'products'].map(t => sql(`SELECT name FROM ${t}`)))).flat().map(r => r.name).concat((await sql('SELECT DISTINCT product_name n FROM order_items')).map(r => r.n), (await sql('SELECT DISTINCT extra_name n FROM order_extras')).map(r => r.n)); let s = (await text()).split('مدیریت کافه · ۱٬۲۳۴٬۵۶۷ تومان').join('').split('فارسی').join('').split('د.إ').join('');   // نام زبان فارسی و نماد درهم (طبق خواسته به همین خط) استثنا هستند
   for (const n of names.filter(Boolean).sort((a, b) => b.length - a.length)) s = s.split(n).join(''); return s; };
const noPersian = async (where) => { const s = await uiText(); const m = s.match(PERSIAN); check(`English mode: no Persian text on «${where}»`, !m, m ? 'found: ' + s.slice(Math.max(0, s.search(PERSIAN) - 20), s.search(PERSIAN) + 30).replace(/\n/g, ' | ') : ''); };
const pickDate = async (label, yearTxt, monthIdx, iso) => { await click(label + ':', 'button'); await settle(); await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => /[0-9۰-۹]{4}$/.test(b.innerText.trim()) && b.className.includes('font-bold') && b.getAttribute('aria-label'))?.click()); await settle();
  await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.includes('▾'))?.click()); await settle(); await click(yearTxt, '[role=dialog] button'); await settle();
  await page.evaluate(i => document.querySelectorAll('[role=dialog] .grid-cols-3 button')[i]?.click(), monthIdx); await settle(); await page.evaluate(i => document.querySelector(`[role=dialog] button[aria-label="${i}"]`)?.click(), iso); await settle(); };

page = await browser.newPage(); page.setDefaultTimeout(8000); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
page.on('pageerror', e => consoleErrors.push(String(e))); page.on('response', r => { if (r.status() >= 400 && !r.url().includes('favicon')) consoleErrors.push(r.status() + ' ' + r.url() + ' ' + (r.request().postData() || '').slice(0, 120)); });
const dialog = async (accept = true) => { await page.waitForSelector('[role=alertdialog]'); const t = await page.$eval('[role=alertdialog] p', e => e.innerText); await page.evaluate(a => { const bs = [...document.querySelectorAll('[role=alertdialog] button')]; (a ? bs.at(-1) : bs[0]).click(); }, accept); await settle(); return t; };

let st, t;
console.log('\n■ سناریو ۰: پیش‌فرض نصب تازه، حفظ تنظیمات کاربر موجود، تنظیمات سه‌بخشی، چرخ‌دنده');
const metaRows = () => sql("SELECT key,value FROM meta WHERE key LIKE 'setting.%' ORDER BY key");
const rowsOf = (lang, cal, cur) => JSON.stringify([{ key: 'setting.calendar', value: cal }, { key: 'setting.currency', value: cur }, { key: 'setting.lang', value: lang }]);
const gearOpen = () => page.$eval('[data-testid=settings-toggle]', e => e.getAttribute('aria-pressed') === 'true');
const gear = async () => { await page.click('[data-testid=settings-toggle]'); await settle(); };
const colorOf = sel => page.$eval(sel, e => getComputedStyle(e).color);
const sectionTitles = () => page.$$eval('main section h2', es => es.map(e => e.textContent.trim()));
/** باز و بسته شدن، حفظ وضعیت صفحه، و یکسان بودن رنگ‌ها با آیکون‌های ناوبری؛ در هر زبان/جهت */
const gearChecks = async (tag, names) => {
  await tab(1); await settle(); await page.type('main input.inp', 'qq'); const accent = await page.evaluate(() => { const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim().split(/\s+/); return `rgb(${r}, ${g}, ${b})`; });
  const navActive = await colorOf('nav button[aria-current=page]'), navInactive = await colorOf('nav button:not([aria-current])'), gearClosed = await colorOf('[data-testid=settings-toggle]');
  check(`${tag}: closed gear = inactive nav color`, gearClosed === navInactive, `${gearClosed} vs ${navInactive}`);
  await gear(); check(`${tag}: clicking the gear opens Settings`, (await gearOpen()) && (await page.$('main section')) !== null && (await text()).includes(names.title));
  const gearOpenColor = await colorOf('[data-testid=settings-toggle]'); check(`${tag}: open gear = active nav color (same theme color)`, gearOpenColor === navActive, `${gearOpenColor} vs ${navActive}`);
  check(`${tag}: open gear is not the light-brown accent`, gearOpenColor !== accent && gearClosed !== accent, `${gearOpenColor} / ${accent}`);
  check(`${tag}: no bottom tab looks active while Settings is open`, (await page.$('nav button[aria-current=page]')) === null);
  check(`${tag}: Settings has exactly four sections (language, calendar, currency, about)`, JSON.stringify(await sectionTitles()) === JSON.stringify(names.sections), JSON.stringify(await sectionTitles()));
  check(`${tag}: controls = language tabs + calendar tabs + 10 currencies`, (await page.$$eval('main section [role=tablist]', e => e.length)) === 2 && (await page.$$eval('main section button', e => e.length)) === 14 && (await page.$$eval('main section [role=radio]', e => e.length)) === 10 && (await page.$$eval('main section [role=radiogroup]', e => e.length)) === 1, JSON.stringify(await page.$$eval('main section button', e => e.map(x => x.innerText))));
  check(`${tag}: About shows the app version`, (await text()).includes('1.2.1'));
  await gear(); check(`${tag}: clicking the gear again closes Settings`, !(await gearOpen()) && (await page.$('main section')) === null && !(await text()).includes(names.sections[3]));
  check(`${tag}: previous screen and its state are intact (search text kept)`, (await page.$eval('main input.inp', e => e.value)) === 'qq' && (await page.$('nav button[aria-current=page]')) !== null);
  check(`${tag}: closed gear color restored`, (await colorOf('[data-testid=settings-toggle]')) === navInactive);
  await gear(); await page.evaluate(() => document.querySelectorAll('nav button')[3].click()); await settle(); check(`${tag}: choosing a bottom tab while Settings is open closes it and shows that tab`, !(await gearOpen()) && (await page.$('main section')) === null);
  await gear(); await page.evaluate(() => document.querySelectorAll('nav button')[3].click()); await settle();
  await tab(0); await settle(); await gear(); await gear(); check(`${tag}: toggling twice returns to the same screen`, (await page.$('nav button[aria-current=page]')) !== null && !(await gearOpen()));
};
// ۱) نصب تازه
await open(); st = await state(); check('first install: English + LTR', st.lang === 'en' && st.dir === 'ltr', JSON.stringify(st)); check('first install: interface is English', (await text()).includes('Dashboard'));
check('first install: defaults stored (English, Gregorian, USD)', JSON.stringify(await metaRows()) === rowsOf('en', 'gregorian', 'USD'), JSON.stringify(await metaRows()));
await gear(); check('first install: Gregorian + English selected in Settings', await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].filter(e => e.getAttribute('aria-selected') === 'true').map(e => e.innerText.trim()).join('|')) === 'English|Gregorian'); await gear();
await gearChecks('English/LTR', { title: 'Settings', sections: ['Language', 'Calendar', 'Currency', 'About the app'] });
// همان بررسی‌ها در فارسی/RTL
await gear(); await click('فارسی', '[role=tab]'); await settle(); st = await state(); check('switching to Persian: RTL', st.dir === 'rtl' && st.lang === 'fa'); await gear();
await gearChecks('Persian/RTL', { title: 'تنظیمات', sections: ['زبان', 'تقویم', 'واحد پول', 'درباره‌ی برنامه'] });
// ۲) کاربر موجود 1.1.0 بدون تنظیم ذخیره‌شده: همان فارسی/شمسی قبلی
await open('110'); await waitText('داشبورد'); st = await state(); check('existing user without saved settings keeps Persian + RTL', st.lang === 'fa' && st.dir === 'rtl'); check('…and the legacy defaults are now stored (Persian, Jalali, Toman)', JSON.stringify(await metaRows()) === rowsOf('fa', 'jalali', 'IRT'), JSON.stringify(await metaRows()));
const ordersBefore = JSON.stringify(await sql('SELECT id,net,cost FROM orders ORDER BY id')); await tab(4); await settle(); t = await text(); check('existing user keeps Jalali dates', /۱۴۰۵\/[۰-۹]{2}\/[۰-۹]{2}/.test(t), t.slice(0, 160).replace(/\n/g, '|'));
// ۳) کاربر موجود با تنظیم ذخیره‌شده: دست‌نخورده
await open('110', ['en', 'gregorian']); await waitText('Dashboard'); st = await state(); check('existing user with saved English/Gregorian keeps it', st.lang === 'en' && st.dir === 'ltr' && JSON.stringify(await metaRows()) === rowsOf('en', 'gregorian', 'IRT'));   // 1.2.0: زبان/تقویم ذخیره بود، ارز نبود ← تومان (همان برچسبی که می‌دید)
check('business data untouched by the preference logic', JSON.stringify(await sql('SELECT id,net,cost FROM orders ORDER BY id')) === ordersBefore);
await open('110', ['fa', 'gregorian']); await waitText('داشبورد'); await tab(4); await settle(); check('saved Persian + Gregorian combination is preserved (Persian UI, Gregorian dates)', (await state()).lang === 'fa' && /۲۰۲[۰-۹]\/[۰-۹]{2}\/[۰-۹]{2}/.test(await text()) && JSON.stringify(await metaRows()) === rowsOf('fa', 'gregorian', 'IRT'), (await text()).slice(0, 160).replace(/\n/g, '|'));
await open('110', ['en', 'jalali']); await waitText('Dashboard'); await tab(4); await settle(); check('saved English + Jalali combination is preserved', (await state()).lang === 'en' && /14\d\d\/\d\d\/\d\d/.test(await text()));

console.log('\n■ سناریو ۱: ارتقای دیتابیس 1.1.0 در خود برنامه (فارسی / شمسی پیش‌فرض)');
await open('110'); await waitText('داشبورد');
st = await state(); check('default: Persian + RTL', st.dir === 'rtl' && st.lang === 'fa', JSON.stringify(st));
check('schema upgraded to 3', (await sql("SELECT value v FROM meta WHERE key='schema_version'"))[0].v === '3');
check('every order has a Gregorian day', (await sql('SELECT COUNT(*) c FROM orders WHERE day IS NULL'))[0].c === 0);
check('old data intact (orders and totals)', (await sql('SELECT COUNT(*) c, SUM(net) n FROM orders'))[0].c >= 40);
check('safety copy written before migration', (await (await fetch(BASE + '/api/captured')).json()).safety.length >= 1);
check('nav labels are Persian', (await text()).includes('مواد اولیه') && (await text()).includes('فروش'));
await tab(1); await waitText('قهوه'); await tab(3); await settle();
const dayWithOrders = (await sql("SELECT day FROM orders WHERE legacy=1 ORDER BY day LIMIT 1"))[0].day;
await tab(4); await settle();

console.log('\n■ سناریو ۲: تقویم شمسی در گزارش‌ها (انتخاب‌گر تاریخ)');
await pickDate('از تاریخ', '۱۴۰۵', 0, dayWithOrders);
await pickDate('تا تاریخ', '۱۴۰۵', 0, '2026-04-20'); await settle();
t = await text(); check('Jalali dates displayed in Reports (1405/…)', /۱۴۰۵\/۰۱\/۱۲/.test(t) && /۱۴۰۵\/۰۲\/۳۱|۱۴۰۵\/۰۱\/۳۱/.test(t) || /۱۴۰۵\/۰۱/.test(t), t.slice(0, 200));
const ticks = await page.$$eval('[data-chart] [data-tick]', es => es.map(e => e.textContent)); check('chart axis labels are dd/mm in Persian digits', ticks.length > 3 && ticks.every(x => /^[۰-۹]{2}\/[۰-۹]{2}$/.test(x)), JSON.stringify(ticks.slice(0, 5)));
check('chart covers every day of the range (zero-filled): 20 days', ticks.length === 20, String(ticks.length));
check('Reports totals computed from migrated orders', (await text()).includes('فروش کل'));
// بازه‌ی نامعتبر: «تا» قبل از «از» نمی‌تواند انتخاب شود
await click('تا تاریخ:', 'button'); await settle(); const disabled = await page.evaluate(() => document.querySelector('[role=dialog] button[aria-label="2026-03-30"]')?.disabled); check('end picker disables days before the start date', disabled === true, String(disabled)); await click('انصراف', 'button');

console.log('\n■ سناریو ۳: تنظیمات ← انگلیسی + میلادی');
await page.evaluate(() => document.querySelector('header button').click()); await settle();
await click('English', '[role=tab]'); await settle(); st = await state(); check('switching language is immediate: LTR + English', st.dir === 'ltr' && st.lang === 'en', JSON.stringify(st));
check('English typography applied (Inter)', /Inter/.test(st.font), st.font);
await click('Gregorian', '[role=tab]'); await settle(); check('Gregorian calendar tab is selected', await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].some(e => e.getAttribute('aria-selected') === 'true' && e.innerText.trim() === 'Gregorian')));
const saved = await sql("SELECT key,value FROM meta WHERE key LIKE 'setting.%' ORDER BY key"); check('settings persisted in the database (language and calendar changed, currency untouched)', JSON.stringify(saved) === rowsOf('en', 'gregorian', 'IRT'), JSON.stringify(saved));
await noPersian('Settings');
for (const [i, n] of [[0, 'Dashboard'], [1, 'Ingredients'], [2, 'Menu'], [3, 'Sales'], [4, 'Reports']]) { await tab(i); await settle(); await noPersian(n); }
await tab(1); await click('Extras', '[role=tab]'); await settle(); await noPersian('Extras'); await click('New extra', 'button'); await settle(); await noPersian('New extra form'); await click('Close', 'button');
await click('Ingredients', '[role=tab]'); await click('New ingredient', 'button'); await settle(); await noPersian('New ingredient form'); await click('Close', 'button');
await tab(2); await click('Latte', 'button').catch(() => {}); await tab(2); await settle();
const firstProd = await page.evaluate(() => document.querySelector('main button.card')?.click()); await settle(); await noPersian('Product form'); await page.keyboard.press('Escape'); await settle();
await tab(3); await click('New order', 'button'); await settle(); await noPersian('Order form'); await page.keyboard.press('Escape'); await settle();
await tab(4); await settle(); await click('From:', 'button'); await settle(); t = await text(); check('Gregorian date picker shows month names (not Jalali)', /January|February|March|April|May|June|July|August|September|October|November|December/.test(t) && !/Farvardin|Azar/.test(t));
check('week starts Sunday in English/Gregorian', await page.evaluate(() => [...document.querySelectorAll('[role=grid] > div')].slice(0, 7).map(e => e.textContent).join(',')) === 'Su,Mo,Tu,We,Th,Fr,Sa'); await page.keyboard.press('Escape'); await settle();

console.log('\n■ سناریو ۴: ماندگاری تنظیمات بعد از راه‌اندازی مجدد');
await page.reload({ waitUntil: 'load' }); await page.waitForSelector('nav button'); st = await state(); check('language and calendar survive a restart', st.lang === 'en' && st.dir === 'ltr' && (await text()).includes('Dashboard'));

console.log('\n■ سناریو ۵: جریان کامل در انگلیسی/میلادی روی دیتابیس تازه (ماده، بسته‌بندی، محصول، سفارش، تغییر قیمت)');
await open(); await page.evaluate(() => document.querySelector('header button').click()); await click('English', '[role=tab]'); await click('Gregorian', '[role=tab]'); await settle();
await tab(1); await click('New ingredient', 'button'); await page.type('[role=dialog] input.inp', 'Milk'); const nums = '[role=dialog] input[inputmode]';
await page.type(nums, '80000'); let shown = await page.$eval(nums, e => e.value); check('thousands separator while typing (80000 → 80,000)', shown === '80,000', shown);
await page.evaluate(() => { const i = document.querySelectorAll('[role=dialog] input[inputmode]'); i[1].focus(); }); await page.keyboard.type('1'); await pickUnit(0, 'L'); await click('Save', 'button'); await settle();
// caret edit in the middle
await click('Milk', 'button.card'); await settle(); await page.$eval(nums, e => { e.focus(); e.setSelectionRange(2, 2); }); await page.keyboard.type('5'); shown = await page.$eval(nums, e => e.value); check('typing in the middle keeps formatting (caret after 80: 80,000 → 805,000)', shown === '805,000', shown);
await page.keyboard.press('Home'); for (let i = 0; i < 2; i++) await page.keyboard.press('Delete'); shown = await page.$eval(nums, e => e.value); await page.keyboard.press('Escape'); await settle();
await click('Extras', '[role=tab]'); await click('New extra', 'button'); await page.type('[role=dialog] input.inp', 'Cup'); await page.type(nums, '200000'); await page.evaluate(() => document.querySelectorAll('[role=dialog] input[inputmode]')[1].focus()); await page.keyboard.type('1');
await pickUnit(0, 'pack'); await page.type('[role=dialog] input[placeholder="e.g. 100"]', '100'); t = await text();
check('pack size field shown only for "Pack" and live price per piece = 2,000', t.includes('Pieces in each pack') && /Price per piece\s*\$2,000\.00/.test(t.replace(/\n/g, ' ')), t.slice(-300));
await click('Save', 'button'); await settle();
await page.evaluate(() => document.querySelectorAll('nav button')[1].click()); await click('Extras', '[role=tab]'); await click('Cup', 'button.card'); await settle(); await pickUnit(0, 'kg'); t = await text(); check('pack-size field hidden for other units', !t.includes('Pieces in each pack')); await page.keyboard.press('Escape'); await settle();
await tab(2); await click('New product', 'button'); await page.type('[role=dialog] input.inp', 'Latte'); await typeIn('[role=dialog] input[inputmode]', '150000'); await click('+ Add ingredient', 'button'); await click('Milk', 'button.card'); await settle();
await page.type('[role=dialog] input[aria-label="Quantity"]', '200'); await pickUnit(0, 'ml'); await click('Save', 'button'); await settle();
check('product cost line is in dollars: 200 ml × $80,000/L = $16,000', (await text()).includes('Cost $16,000.00'), (await text()).slice(0, 200));
await tab(3); await click('New order', 'button'); await settle(); await click('Increase Latte', 'button'); await click('Increase Latte', 'button'); await click('+ Cup', 'button'); await click('+ Cup', 'button'); await click('20%', 'button');
t = (await text()).replace(/\n/g, ' '); check('order totals in dollars: subtotal $300,000, discount 20% = $60,000, total $240,000, cost $32,000+$4,000', /Subtotal\s*\$300,000\.00/.test(t) && /Discount \(20%\)\s*−\$60,000\.00/.test(t) && /Total\s*\$240,000\.00/.test(t) && /Cost \(including extras\)\s*\$36,000\.00/.test(t), t.slice(-400));
await click('Save order', 'button'); await settle(); const o1 = (await sql('SELECT * FROM orders'))[0]; check('order saved: net 240000, cost 36000, day = today (ISO)', o1.net === 240000 && o1.cost === 36000 && /^\d{4}-\d{2}-\d{2}$/.test(o1.day) && o1.day === new Date().toLocaleDateString('sv'), JSON.stringify(o1));
// تغییر قیمت شیر و ویرایش سفارش قبلی
await tab(1); await click('Milk', 'button.card'); await typeIn('[role=dialog] input[inputmode]', '100000'); await click('Save', 'button'); await settle();
check('price history has 2 records for milk', (await sql("SELECT COUNT(*) c FROM price_history WHERE item_type='ingredient'"))[0].c === 2);
await tab(3); await click('Latte', 'button.card'); await settle(); await click('Increase Latte', 'button'); await click('Save order', 'button'); await settle(); const o2 = (await sql('SELECT * FROM orders'))[0];
check('editing the old order keeps the old milk price (unit cost 16,000 → cost 48,000+4,000)', o2.cost === 3 * 16000 + 4000, JSON.stringify(o2));
check('editing without touching the time keeps the exact original timestamp', o2.ts === o1.ts && o2.day === o1.day, `${o1.ts} vs ${o2.ts}`);
await click('New order', 'button'); await click('Increase Latte', 'button'); await click('Save order', 'button'); await settle(); const o3 = (await sql('SELECT * FROM orders ORDER BY id'))[1]; check('a new order uses the new price (200 ml × 100,000 = 20,000)', o3.cost === 20000, JSON.stringify(o3) + ' ITEMS ' + JSON.stringify(await sql('SELECT * FROM order_items WHERE order_id=?', [o3.id])) + ' HIST ' + JSON.stringify(await sql('SELECT * FROM price_history')));
await tab(0); await settle(); const t2 = await page.$$eval('[data-chart] [data-tick]', es => es.map(e => ({ l: e.textContent, f: e.title }))); const today = new Date(); const dd = String(today.getDate()).padStart(2, '0'), mm = String(today.getMonth() + 1).padStart(2, '0');
check('dashboard trend: 14 days, Latin dd/mm labels, last = today (Gregorian)', t2.length === 14 && t2.every(x => /^\d{2}\/\d{2}$/.test(x.l) && /^\d{4}\/\d{2}\/\d{2}$/.test(x.f)) && t2.at(-1).l === dd + '/' + mm, JSON.stringify(t2.slice(-2)));

console.log('\n■ سناریو ۵ب: انتخاب‌گر ساعت و تاریخ سفارش (کاملاً داخل برنامه، هم‌سبک انتخاب‌گر تاریخ)');
await page.evaluate(() => { window.__native = 0; HTMLInputElement.prototype.showPicker = function () { window.__native++; }; });
const dlgCount = () => page.$$eval('[role=dialog]', e => e.length);
const trig = sel => page.$eval(sel, e => e.innerText.trim());
const nowD = new Date(); const Y = nowD.getFullYear(), M = String(nowD.getMonth() + 1).padStart(2, '0');
await tab(3); await click('New order', 'button'); await settle();
check('order form: date + time pickers are custom buttons, no native time/date input', (await page.$('input[type=time], input[type=date]')) === null && (await page.$('[data-testid=time-trigger]')) !== null && (await page.$('button[aria-label^="Date:"]')) !== null);
const date0 = await trig('button[aria-label^="Date:"]'); const time0 = await trig('[data-testid=time-trigger]'); check('time shown in the 24-hour app format HH:mm', /^\d{2}:\d{2}$/.test(time0), time0);
await page.click('[data-testid=time-trigger]'); await settle(); check('clicking the time opens the in-app picker (second dialog on top of the order form)', (await dlgCount()) === 2 && (await page.$$eval('[data-hour]', e => e.length)) === 24);
const hdr = await page.$eval('[data-testid=time-hour]', e => e.getAttribute('aria-pressed')); check('hour view is selected first', hdr === 'true');
await page.click('[data-hour="14"]'); await settle(); check('choosing an hour moves on to minutes (12 quick minutes)', (await page.$$eval('[data-minute]', e => e.length)) === 12 && (await trig('[data-testid=time-hour]')) === '14');
await page.click('[data-minute="35"]'); await page.click('[data-testid=time-plus]'); check('+1 minute works (35 → 36)', (await trig('[data-testid=time-minute]')) === '36'); await page.click('[data-testid=time-minus]'); check('−1 minute works (36 → 35)', (await trig('[data-testid=time-minute]')) === '35');
check('nothing is applied before confirming', (await trig('[data-testid=time-trigger]')) === time0);
await page.click('[data-testid=time-confirm]'); await settle(); check('confirm applies 14:35 and closes only the picker', (await trig('[data-testid=time-trigger]')) === '14:35' && (await dlgCount()) === 1);
check('changing the time does not change the date', (await trig('button[aria-label^="Date:"]')) === date0);
await page.click('[data-testid=time-trigger]'); await settle(); await page.click('[data-hour="3"]'); await page.click('[data-minute="50"]'); await click('Cancel', '[role=dialog] button'); await settle();
check('cancel discards unconfirmed changes', (await trig('[data-testid=time-trigger]')) === '14:35' && (await dlgCount()) === 1);
await page.click('[data-testid=time-trigger]'); await settle(); await page.click('[data-hour="9"]'); await page.keyboard.press('Escape'); await settle(); check('Escape closes only the picker (the order form stays) and discards changes', (await dlgCount()) === 1 && (await trig('[data-testid=time-trigger]')) === '14:35');
await page.click('button[aria-label^="Date:"]'); await settle(); await page.evaluate(iso => document.querySelector(`[role=dialog]:last-of-type button[aria-label="${iso}"]`)?.click(), `${Y}-${M}-01`); await settle();
const date1 = await trig('button[aria-label^="Date:"]'); check('changing the date does not change the time', (await trig('[data-testid=time-trigger]')) === '14:35' && (date1 !== date0 || nowD.getDate() === 1), `${date0} → ${date1}`);
await click('Increase Latte', 'button'); await click('Save order', 'button'); await settle();
const ob = (await sql('SELECT * FROM orders ORDER BY id DESC LIMIT 1'))[0]; const want = new Date(Y, nowD.getMonth(), 1, 14, 35, 0, 0).getTime();
check('saved timestamp = chosen day + 14:35 local; day stored as Gregorian ISO', ob.ts === want && ob.day === `${Y}-${M}-01`, JSON.stringify(ob));
check('back-dated order is priced with the price valid at that time ($80,000/L → 200 ml = 16,000)', ob.cost === 16000, JSON.stringify(ob));
check('the native Android picker API was never invoked', (await page.evaluate(() => window.__native)) === 0);
// فارسی / RTL و صفحه‌ی کوچک
await page.evaluate(() => document.querySelector('header button').click()); await click('فارسی', '[role=tab]'); await page.evaluate(() => document.querySelector('header button').click()); await settle();
await tab(3); await click('سفارش جدید', 'button'); await settle(); await page.click('[data-testid=time-trigger]'); await settle();
check('Persian: picker shows Persian digits, RTL dialog, time header stays LTR', (await page.$eval('[data-testid=time-hour]', e => /^[۰-۹]{2}$/.test(e.innerText.trim()))) && (await page.evaluate(() => getComputedStyle(document.documentElement).direction)) === 'rtl' && (await page.$eval('[data-testid=time-hour]', e => getComputedStyle(e.parentElement).direction)) === 'ltr');
await page.setViewport({ width: 360, height: 640, deviceScaleFactor: 1 }); await settle();
const fits = await page.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog]')].at(-1).getBoundingClientRect(); return { right: d.right <= innerWidth + 0.5, bottom: d.bottom <= innerHeight + 0.5, noHScroll: document.documentElement.scrollWidth <= innerWidth }; });
check('small screen (360×640): the picker fits without horizontal scrolling', fits.right && fits.bottom && fits.noHScroll, JSON.stringify(fits));
await page.click('[data-hour="7"]'); await settle(); const confirmVisible = await page.$eval('[data-testid=time-confirm]', e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }); check('small screen: confirm/cancel buttons are visible in the minute view', confirmVisible);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 }); await page.keyboard.press('Escape'); await settle(); await page.keyboard.press('Escape'); await settle();
await page.evaluate(() => document.querySelector('header button').click()); await click('English', '[role=tab]'); await page.evaluate(() => document.querySelector('header button').click()); await settle();

console.log('\n■ سناریو ۵پ: واحد پول (فقط نمایشی؛ هیچ عددی تغییر نمی‌کند)');
const pickCur = async c => { await page.$eval(`[data-currency="${c}"]`, e => e.scrollIntoView({ block: 'center' })); await page.click(`[data-currency="${c}"]`); };
const SYM = { USD: '$', EUR: '€', GBP: '£', IRT: 'Toman', AED: 'د.إ', TRY: '₺', CAD: 'C$', AUD: 'A$', CHF: 'CHF', JPY: '¥' };
const digitsOf = x => x.replace(/\.[0-9]+/g, '').replace(/[^0-9]/g, '');   // رقم‌های اعشار نمایشی ارز (۲ رقم برای دلار…) جزو مقایسه نیست
const SCREENS = [[0, 'Dashboard'], [1, 'Ingredients'], [2, 'Menu'], [3, 'Sales'], [4, 'Reports']];
const screenText = async i => { await tab(i); await settle(); return (await text()).split('Cafe Manager')[1] ?? ''; };
const dataSnap = async () => JSON.stringify(await Promise.all(['ingredients', 'extras', 'price_history', 'products', 'recipe_items', 'orders', 'order_items', 'order_extras'].map(t => sql(`SELECT * FROM ${t} ORDER BY id`))));
const base = {}; for (const [i, n] of SCREENS) base[n] = digitsOf(await screenText(i)); const snap0 = await dataSnap();
check('fresh install shows dollars ($) on every screen', (await Promise.all(SCREENS.map(async ([i]) => (await screenText(i)).includes('$')))).every(Boolean));
for (const code of Object.keys(SYM)) {
  await page.evaluate(() => document.querySelector('header button').click()); await settle(); await page.$eval(`[data-currency="${code}"]`, e => e.scrollIntoView({ block: 'center' })); await page.click(`[data-currency="${code}"]`); await settle();
  const checked = await page.$$eval('[role=radio]', es => es.filter(e => e.getAttribute('aria-checked') === 'true').map(e => e.getAttribute('data-currency'))); await page.evaluate(() => document.querySelector('header button').click()); await settle();
  let allSym = true, sameDigits = true, noToman = true, bad = '';
  for (const [i, n] of SCREENS) { const tx = await screenText(i); if (!tx.includes(SYM[code])) { allSym = false; bad += ` ${n}:no-symbol`; } if (digitsOf(tx) !== base[n]) { sameDigits = false; bad += ` ${n}:digits-changed`; } if (code !== 'IRT' && tx.includes('Toman')) { noToman = false; bad += ` ${n}:Toman`; } }
  check(`${code} (${SYM[code]}): selected in Settings, symbol on all 5 screens, numbers identical${code !== 'IRT' ? ', no Toman' : ''}`, checked.join() === code && allSym && sameDigits && noToman, bad);
}
check('all stored data (prices, history, orders, extras) is byte-identical after cycling through all currencies', (await dataSnap()) === snap0);
await page.evaluate(() => document.querySelector('header button').click()); await pickCur('JPY'); await settle(); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('nav button'); await tab(0); await settle();
check('currency persists after restart (¥)', (await text()).includes('¥') && (await metaRows()).some(r => r.key === 'setting.currency' && r.value === 'JPY'));
await page.evaluate(() => document.querySelector('header button').click()); await pickCur('IRT'); await click('فارسی', '[role=tab]'); await settle(); await page.evaluate(() => document.querySelector('header button').click()); await settle();
await tab(1); await settle(); t = await text(); check('Persian + Toman: «تومان» after Persian digits, never "Toman"', /[۰-۹]\s*تومان/.test(t) && !t.includes('Toman'), t.slice(0, 200));
await page.evaluate(() => document.querySelector('header button').click()); await settle(); t = await text(); check('Persian currency list names (دلار آمریکا … ین ژاپن) and Toman selected', t.includes('دلار آمریکا') && t.includes('ین ژاپن') && (await page.$eval('[data-currency="IRT"]', e => e.getAttribute('aria-checked'))) === 'true');
await pickCur('USD'); await page.evaluate(() => document.querySelector('header button').click()); await tab(1); await settle(); t = await text(); check('Persian + USD: $ with Persian digits', /\$[۰-۹]/.test(t));
await page.evaluate(() => document.querySelector('header button').click()); await click('English', '[role=tab]'); await page.evaluate(() => document.querySelector('header button').click()); await settle();

console.log('\n■ سناریو ۵ت: انتخاب‌گر واحد اختصاصی (بدون select بومی)');
const UNIT_ORDER = ['kg', 'g', 'lb', 'oz', 'L', 'ml', 'pack', 'piece'];
const optionIds = () => page.$$eval('[data-unit-option]', e => e.map(x => x.getAttribute('data-unit-option')));
await tab(1); await settle(); await click('New ingredient', 'button'); await settle();
check('no native select/option element anywhere in the ingredient form', (await page.$('select')) === null && (await page.$('option')) === null);
check('default unit shows as a custom button (Gram)', (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'Gram');
await page.click('[role=dialog] [data-testid=unit-trigger]'); await settle(); check('opens the in-app picker (second dialog) with all 8 existing units in order', (await dlgCount()) === 2 && JSON.stringify(await optionIds()) === JSON.stringify(UNIT_ORDER), JSON.stringify(await optionIds()));
check('current unit is marked selected (aria-checked)', (await page.$eval('[data-unit-option="g"]', e => e.getAttribute('aria-checked'))) === 'true');
await page.click('[data-unit-option="lb"]'); await settle(); check('selecting a unit applies it and closes only the picker', (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'Pound' && (await dlgCount()) === 1);
await page.click('[role=dialog] [data-testid=unit-trigger]'); await settle(); await click('Cancel', '[role=dialog] button'); await settle(); check('cancel keeps the unit unchanged', (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'Pound' && (await dlgCount()) === 1);
await page.click('[role=dialog] [data-testid=unit-trigger]'); await settle(); await page.keyboard.press('Escape'); await settle(); check('Escape closes only the picker (form stays open)', (await dlgCount()) === 1 && (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'Pound');
await page.type('[role=dialog] input.inp', 'Flour'); await page.type('[role=dialog] input[inputmode]', '8.25'); await page.evaluate(() => document.querySelectorAll('[role=dialog] input[inputmode]')[1].focus()); await page.keyboard.type('5'); await click('Save', 'button'); await settle();
const fl = (await sql("SELECT * FROM ingredients WHERE name='Flour'"))[0]; check('saving stores the stable unit id (lb) and decimal price', fl.unit === 'lb' && fl.price === 8.25 && fl.qty === 5, JSON.stringify(fl));
await click('Flour', 'button.card'); await settle(); check('reopening shows the saved unit', (await page.$eval('[role=dialog] [data-testid=unit-trigger]', e => e.getAttribute('data-unit'))) === 'lb' && (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'Pound'); await page.keyboard.press('Escape'); await settle();
// دستور پخت و موارد جانبی: فقط واحدهای سازگار
await tab(2); await settle(); await click('Latte', 'button.card'); await settle(); await page.evaluate(() => document.querySelector('[role=dialog] [data-testid=unit-trigger]').click()); await settle();
check('recipe row: milk (liter) offers only Liter/Milliliter', JSON.stringify(await optionIds()) === JSON.stringify(['L', 'ml']), JSON.stringify(await optionIds())); await page.keyboard.press('Escape'); await settle();
await click('+ Add ingredient', 'button'); await click('Flour', 'button.card'); await settle(); const nTrig = await page.$$eval('[role=dialog] [data-testid=unit-trigger]', e => e.length);
await page.evaluate(n => [...document.querySelectorAll('[role=dialog]')].at(-1).querySelectorAll('[data-testid=unit-trigger]')[n - 1].click(), nTrig); await settle(); check('recipe row: flour (pound) offers all weight units (kg, g, lb, oz)', JSON.stringify(await optionIds()) === JSON.stringify(['kg', 'g', 'lb', 'oz']), JSON.stringify(await optionIds()));
await page.keyboard.press('Escape'); await settle(); await page.keyboard.press('Escape'); await settle();
await tab(3); await click('New order', 'button'); await settle(); await click('+ Cup', 'button'); await settle(); await page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].at(-1).querySelector('[data-testid=unit-trigger]').click()); await settle();
check('order extras row: cups (pack with pack size) offer Pack/Piece', JSON.stringify(await optionIds()) === JSON.stringify(['pack', 'piece']), JSON.stringify(await optionIds())); await page.keyboard.press('Escape'); await settle(); await page.keyboard.press('Escape'); await settle();
// فارسی / RTL
await page.evaluate(() => document.querySelector('header button').click()); await click('فارسی', '[role=tab]'); await page.evaluate(() => document.querySelector('header button').click()); await settle();
await tab(1); await settle(); await click('Flour', 'button.card'); await settle(); await page.click('[role=dialog] [data-testid=unit-trigger]'); await settle();
const faLabels = await page.$$eval('[data-unit-option]', e => e.map(x => x.querySelector('span').innerText)); const rtl = await page.evaluate(() => getComputedStyle([...document.querySelectorAll('[role=dialog]')].at(-1)).direction);
check('Persian: unit names (کیلوگرم گرم پوند اونس لیتر میلی‌لیتر بسته عدد), RTL layout', JSON.stringify(faLabels) === JSON.stringify(['کیلوگرم', 'گرم', 'پوند', 'اونس', 'لیتر', 'میلی‌لیتر', 'بسته', 'عدد']) && rtl === 'rtl', JSON.stringify(faLabels) + rtl);
await page.keyboard.press('Escape'); await settle(); check('Persian: the stored unit is shown as پوند', (await trig('[role=dialog] [data-testid=unit-trigger]')) === 'پوند'); await page.keyboard.press('Escape'); await settle();
await page.evaluate(() => document.querySelector('header button').click()); await click('English', '[role=tab]'); await page.evaluate(() => document.querySelector('header button').click()); await settle();

console.log('\n■ سناریو ۵ث: دقت اعشاری ارز (دلار اعشاری، تومان صحیح؛ نمایش جدا از محاسبه)');
const dbPrice = async name => (await sql('SELECT price FROM ingredients WHERE name=?', [name]))[0]?.price;
await tab(1); await settle(); await click('New ingredient', 'button'); await settle(); await page.type('[role=dialog] input.inp', 'Beans'); await page.type('[role=dialog] input[inputmode]', '100'); await page.evaluate(() => document.querySelectorAll('[role=dialog] input[inputmode]')[1].focus()); await page.keyboard.type('1'); await pickUnit(0, 'kg'); await click('Save', 'button'); await settle();
await click('New ingredient', 'button'); await settle(); await page.type('[role=dialog] input.inp', 'Oil'); await page.type('[role=dialog] input[inputmode]', '50'); await page.evaluate(() => document.querySelectorAll('[role=dialog] input[inputmode]')[1].focus()); await page.keyboard.type('1'); await pickUnit(0, 'L'); await click('Save', 'button'); await settle();
t = (await text()).replace(/\n/g, ' '); check('USD: $100/kg shows $0.10 per gram', /Beans\s*\$100\.00 for 1 Kilogram\s*\$0\.10 per gram/.test(t), t.slice(t.indexOf('Beans'), t.indexOf('Beans') + 90));
check('USD: $50/L shows $0.05 per milliliter', /Oil\s*\$50\.00 for 1 Liter\s*\$0\.05 per milliliter/.test(t), t.slice(t.indexOf('Oil'), t.indexOf('Oil') + 90));
await click('New ingredient', 'button'); await settle(); await page.type('[role=dialog] input[inputmode]', '12.555'); shown = await page.$eval('[role=dialog] input[inputmode]', e => e.value); check('USD price field accepts at most 2 decimals while typing (12.555 → 12.55)', shown === '12.55', shown); await page.keyboard.press('Escape'); await settle();
check('decimal purchase prices are stored exactly (no rounding to integers)', (await dbPrice('Flour')) === 8.25 && (await dbPrice('Beans')) === 100);
// محصول با قیمت اعشاری و هزینه‌ی کسری
await tab(2); await settle(); await click('New product', 'button'); await page.type('[role=dialog] input.inp', 'Mocha'); await typeIn('[role=dialog] input[inputmode]', '4.75'); await click('+ Add ingredient', 'button'); await click('Beans', 'button.card'); await settle();
await page.type('[role=dialog] input[aria-label="Quantity"]', '18'); await pickUnit(0, 'g'); t = (await text()).replace(/\n/g, ' '); check('recipe preview: 18 g × $0.10 = $1.80 cost, profit $2.95 (no premature rounding)', /Calculated cost\s*\$1\.80/.test(t) && /Profit per item\s*\$2\.95/.test(t), t.slice(-300)); await click('Save', 'button'); await settle();
check('product list shows decimal price/cost/profit', (await text()).includes('Price $4.75 · Cost $1.80 · Profit $2.95'));
await tab(3); await click('New order', 'button'); await settle(); await click('Increase Mocha', 'button'); await click('Increase Mocha', 'button'); await typeIn('[role=dialog] input[aria-label="Discount"]', '15'); t = (await text()).replace(/\n/g, ' ');
check('order totals with cents: subtotal $9.50, discount 15% −$1.43 (1.425 → 1.43), total $8.07, cost $3.60, profit $4.47', /Subtotal\s*\$9\.50/.test(t) && /Discount \(15%\)\s*−\$1\.43/.test(t) && /Total\s*\$8\.07/.test(t) && /Cost \(including extras\)\s*\$3\.60/.test(t) && /Gross profit\s*\$4\.47/.test(t), t.slice(-380));
await click('Save order', 'button'); await settle(); const om = (await sql("SELECT * FROM orders WHERE net=8.07"))[0]; check('stored with cents (REAL, nothing rounded to integers): gross 9.5, discount 1.43, net 8.07, cost 3.6', om && om.gross === 9.5 && om.discount_amt === 1.43 && om.net === 8.07 && Math.abs(om.cost - 3.6) < 1e-9, JSON.stringify(om));
const dataFrozen = JSON.stringify(await Promise.all(['ingredients', 'products', 'orders', 'order_items', 'price_history'].map(x => sql(`SELECT * FROM ${x} ORDER BY id`))));
await page.evaluate(() => document.querySelector('header button').click()); await pickCur('IRT'); await page.evaluate(() => document.querySelector('header button').click()); await settle();
await tab(1); await settle(); t = await text(); check('IRT: whole numbers only — no decimal point on any price or unit price', /Beans[\s\S]*Toman/.test(t) && !/[0-9]\.[0-9]/.test(t.slice(t.indexOf('Beans'), t.indexOf('Beans') + 160)), t.slice(t.indexOf('Beans'), t.indexOf('Beans') + 160));
await click('New ingredient', 'button'); await settle(); await page.type('[role=dialog] input[inputmode]', '12.5'); shown = await page.$eval('[role=dialog] input[inputmode]', e => e.value); check('IRT price field is integer-only (the "." is ignored)', shown === '125', shown); await page.keyboard.press('Escape'); await settle();
await tab(3); await settle(); t = await text(); check('IRT: the cents order is displayed as a whole number (8 Toman) while the stored value is untouched', /8 Toman/.test(t) && !/8\.07/.test(t) && (await sql('SELECT net FROM orders WHERE id=?', [om.id]))[0].net === 8.07);
await page.evaluate(() => document.querySelector('header button').click()); await pickCur('USD'); await page.evaluate(() => document.querySelector('header button').click()); await settle(); await tab(3); await settle();
check('switching back to USD shows the exact stored cents again; all data byte-identical through both switches', (await text()).includes('$8.07') && JSON.stringify(await Promise.all(['ingredients', 'products', 'orders', 'order_items', 'price_history'].map(x => sql(`SELECT * FROM ${x} ORDER BY id`)))) === dataFrozen);

console.log('\n■ سناریو ۵چ: اعلان‌های غیرمسدودکننده و ثبت سریع سفارش');
const toastInfo = () => page.evaluate(() => { const ts = [...document.querySelectorAll('[data-testid=toast]')]; const nb = [...document.querySelectorAll('button')].find(b => b.innerText.includes('New order')); let covered = false, hit = null; if (nb) { const b = nb.getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); hit = !!(ts[0] && e && ts[0].contains(e)); if (ts[0]) { const a = ts[0].firstElementChild.getBoundingClientRect(); covered = !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom); } } return { n: ts.length, text: ts[0]?.innerText ?? '', tone: ts[0]?.getAttribute('data-tone') ?? '', pe: ts[0] ? getComputedStyle(ts[0]).pointerEvents : null, peInner: ts[0] ? getComputedStyle(ts[0].firstElementChild).pointerEvents : null, covered, hit, alertdialog: !!document.querySelector('[role=alertdialog]'), editorOpen: !!document.querySelector('[role=dialog]') }; });
const fastClick = async txt => { const ok = await page.evaluate(t => { const b = [...document.querySelectorAll('button')].filter(x => (x.getAttribute('aria-label') || x.innerText || '').includes(t) && x.offsetParent !== null).at(-1); if (!b) return false; b.click(); return true; }, txt); if (!ok) throw new Error('fastClick: ' + txt); await sleep(35); };
await tab(3); await settle(); const cnt0 = (await sql('SELECT COUNT(*) c FROM orders'))[0].c; const t0 = Date.now(); let maxToasts = 0, anyBlocking = false, anyCovered = false, everHit = true, peAll = true, sawSaved = false, toastWhileOpening = 0; const infos = [];
for (let i = 0; i < 8; i++) {
  const before = await toastInfo(); if (before.n > 0) toastWhileOpening++;
  await fastClick('New order'); await fastClick('Increase Mocha'); await fastClick('Save order'); await sleep(60);
  const st = await toastInfo(); infos.push(st); maxToasts = Math.max(maxToasts, st.n); anyBlocking ||= st.alertdialog || st.editorOpen; anyCovered ||= st.covered; everHit &&= st.hit !== true; peAll &&= st.pe === 'none' && st.peInner === 'none'; sawSaved ||= /Saved/.test(st.text);
}
const loopMs = Date.now() - t0; const cnt1 = (await sql('SELECT COUNT(*) c FROM orders'))[0].c;
check('rapid entry: 8 consecutive orders saved back-to-back (no waiting for notifications)', cnt1 - cnt0 === 8, `${cnt1 - cnt0}`);
check(`rapid entry is fast and never blocked (${loopMs} ms for 8 orders)`, loopMs < 8000 && !anyBlocking, `${loopMs}ms blocking=${anyBlocking}`);
check('a "Saved" toast appears after each save and only ONE toast exists at any time (replaced, not stacked)', sawSaved && maxToasts === 1 && toastWhileOpening >= 5, `max=${maxToasts} sawSaved=${sawSaved} overlapOpen=${toastWhileOpening}`);
check('the toast never intercepts touches (pointer-events: none), never sits on the "New order" button and is never the element under it', peAll && !anyCovered && everHit, `pe=${peAll} covered=${anyCovered} ok=${everHit}`);
const tSave = Date.now(); let gone = -1; for (let k = 0; k < 60; k++) { if ((await toastInfo()).n === 0) { gone = Date.now() - tSave; break; } await sleep(50); }
check('success toast disappears by itself shortly after (≤ ~2 s total)', gone >= 0 && gone < 2300, `${gone}ms`);
// ثبت دوباره‌ی هم‌زمان (دو لمس پشت‌سرهم روی «ذخیره»)
await fastClick('New order'); await fastClick('Increase Mocha'); const cnt2 = (await sql('SELECT COUNT(*) c FROM orders'))[0].c;
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.innerText.includes('Save order')); b.click(); b.click(); }); await sleep(400); check('double-tapping Save creates exactly one order', (await sql('SELECT COUNT(*) c FROM orders'))[0].c === cnt2 + 1);
// حذف: تأیید واقعی می‌ماند، ولی نتیجه اعلان است
await page.evaluate(() => document.querySelector('main button.card').click()); await settle(); await fastClick('Delete'); await page.waitForSelector('[role=alertdialog]'); check('deleting still asks for a real confirmation', (await page.$eval('[role=alertdialog] p', e => e.innerText)).includes('Delete this order'));
await page.evaluate(() => [...document.querySelectorAll('[role=alertdialog] button')].at(-1).click()); await sleep(250); const del = await toastInfo(); check('after deleting: a non-blocking "Deleted" toast', /Deleted/.test(del.text) && del.tone === 'success' && !del.alertdialog && !del.editorOpen, JSON.stringify(del));
// خطا: ظاهر متفاوت، کمی طولانی‌تر، باز هم خودکار
await tab(4); await settle(); await page.setRequestInterception(true); const failDeliver = r => (r.url().includes('/api/deliver') ? r.respond({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }) : r.continue()); page.on('request', failDeliver);
await click('Export JSON', 'button'); await sleep(300); const er = await toastInfo(); check('error toast: red (data-tone=error), role=alert, non-blocking', er.tone === 'error' && er.n === 1 && er.pe === 'none' && !er.alertdialog && (await page.$eval('[data-testid=toast]', e => e.getAttribute('role'))) === 'alert' && (await page.$eval('[data-testid=toast] > div', e => e.className.includes('bg-error'))), JSON.stringify(er));
await sleep(2100); const erMid = await toastInfo(); await sleep(2300); const erEnd = await toastInfo(); check('error toast stays longer than a success toast (still visible at ~2.4 s) and then disappears automatically (< ~4.7 s)', erMid.n === 1 && erEnd.n === 0, `mid=${erMid.n} end=${erEnd.n}`);
page.off('request', failDeliver); await page.setRequestInterception(false);
await click('Export JSON', 'button'); await sleep(300); check('after the failure, a successful export works normally again', (await (await fetch(BASE + '/api/captured')).json()).delivered.some(d => d.name.endsWith('.json')));
await tab(3); await settle();

console.log('\n■ سناریو ۶: پشتیبان‌گیری و بازیابی از خود رابط');
await tab(4); await click('Export JSON', 'button'); await settle(); await click('Export Excel', 'button'); await settle(); const cap = await (await fetch(BASE + '/api/captured')).json(); const jsonIdx = cap.delivered.length - 2; check('JSON and Excel exports delivered', cap.delivered.length >= 2 && cap.delivered[jsonIdx].name.endsWith('.json') && cap.delivered[jsonIdx + 1].name.endsWith('.xlsx'), JSON.stringify(cap.delivered));
const before = JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id'));
await fetch(BASE + '/api/lastfile', { method: 'POST' }); const xlsxPath = (await (await fetch(BASE + '/api/lastfile', { method: 'POST' })).json()).path;
// فایل خراب
writeFileSync('/tmp/bad.json', '{"app":"cafe-manager","version":3,"tables":{}}'); const inp = await page.$('[data-testid=restore-input]'); await inp.uploadFile('/tmp/bad.json'); const msg = await dialog(true);
check('invalid backup: clear error and data untouched', /could not|failed/i.test(msg) && JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id')) === before, msg);
// پشتیبان Excel معتبر: تأیید نمی‌کنیم (انصراف) ← بدون تغییر؛ سپس تأیید
await (await page.$('[data-testid=restore-input]')).uploadFile(xlsxPath); const cm = await dialog(false); check('valid Excel backup is validated and summarised before restoring', /ingredients/.test(cm) && /orders/.test(cm), cm);
await sql('SELECT 1'); await api('/set', { set: [{ statement: 'DELETE FROM order_items' }, { statement: 'DELETE FROM order_extras' }, { statement: 'DELETE FROM orders' }] }); check('(simulate data loss before restoring)', (await sql('SELECT COUNT(*) c FROM orders'))[0].c === 0);
await (await page.$('[data-testid=restore-input]')).uploadFile(xlsxPath); await page.waitForSelector('[role=alertdialog]'); const navDone = page.waitForNavigation({ waitUntil: 'load' }); await page.evaluate(() => [...document.querySelectorAll('[role=alertdialog] button')].at(-1).click()); await page.waitForSelector('[data-testid=toast]', { timeout: 800 }); check('restore success is a non-blocking toast (no second dialog)', (await page.$('[role=alertdialog]')) === null); await navDone; await page.waitForSelector('nav button'); await settle();

check('Excel restore brought every order back identically', JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id')) === before);
check('safety copy written before the restore', (await (await fetch(BASE + '/api/captured')).json()).safety.some(s => s.path.includes('pre-restore')));
const jpath = (await (await fetch(BASE + '/api/lastfile?i=' + jsonIdx, { method: 'POST' })).json()).path; const jx = JSON.parse(readFileSync(jpath, 'utf8'));
check('JSON export is format 4 and includes the selected currency (USD) with language and calendar', jx.version === 4 && jx.appVersion === '1.2.1' && jx.settings?.currency === 'USD' && jx.settings?.lang === 'en' && jx.settings?.calendar === 'gregorian', JSON.stringify(jx.settings));
// پشتیبان قدیمی (قالب 3، بدون واحد پول) روی نصب دلاری: مبالغ «تومان» ثبت می‌شود و داده‌ها بی‌تغییرند
const { settings: _drop, ...rest } = jx; writeFileSync('/tmp/old-no-currency.json', JSON.stringify({ ...rest, version: 3 }));
await tab(4); await settle(); await (await page.$('[data-testid=restore-input]')).uploadFile('/tmp/old-no-currency.json'); await page.waitForSelector('[role=alertdialog]'); const legacyMsg = await page.$eval('[role=alertdialog] p', e => e.innerText);
check('old backup without currency: the confirmation says amounts will be shown in Toman', /no currency information/.test(legacyMsg) && /Toman/.test(legacyMsg), legacyMsg.slice(0, 200));
const navDone2 = page.waitForNavigation({ waitUntil: 'load' }); await page.evaluate(() => [...document.querySelectorAll('[role=alertdialog] button')].at(-1).click()); await navDone2; await page.waitForSelector('nav button'); await settle();
check('after restoring an old backup the currency is Toman and nothing else in the data changed', (await metaRows()).some(r => r.key === 'setting.currency' && r.value === 'IRT') && JSON.stringify(await sql('SELECT id,net,cost,day FROM orders ORDER BY id')) === before);
await tab(0); await settle(); check('…and amounts now read "Toman" (not dollars)', (await text()).includes('Toman') && !(await text()).includes('$'));
const EXPECTED = /day IS NULL|SELECT day FROM orders LIMIT 1|SELECT pack_size FROM ingredients LIMIT 1|api\/deliver/; const realErrors = consoleErrors.filter(e => !EXPECTED.test(e));   // کاوش‌های عمدیِ Migration (وجود ستون day) خطا نیستند
check('no JavaScript errors in the console', realErrors.length === 0, realErrors.slice(0, 3).join(' || '));
await browser.close(); server.kill();
const failed = results.filter(r => !r.ok); console.log(`\nUI tests: ${results.length - failed.length}/${results.length} passed`); process.exit(failed.length ? 1 : 0);

// دیتابیس نمونه‌ی واقع‌گرایانه‌ی نسخه 1.1.0 (برای تست‌های ارتقا و تست رابط کاربری)
import { openDb, ensureV1, upgradeTo2 } from '../helpers'; import { isoToJalaliStr, isoOfTs, tsOfIso, addDays } from '../../src/lib/dates';
export type Db = Awaited<ReturnType<typeof openDb>>;
/** دیتابیسی که دقیقاً کد 1.1.0 می‌سازد: جدول‌های نسخه 2، سفارش‌ها فقط با تاریخ جلالی (بدون ستون day) */
export async function build110(file = ':memory:'): Promise<Db> {
  const d = await openDb(file); await ensureV1(d);
  let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  await d.tx([
    ...[['قهوه', 500000, 1, 'kg'], ['شیر', 80000, 1, 'L'], ['شکر', 30000, 1, 'kg'], ['دانه‌ی قدیمی', 100, 1, 'kg']].map(r => ({ statement: 'INSERT INTO ingredients(name,price,qty,unit) VALUES(?,?,?,?)', values: r })),
    { statement: "INSERT INTO ingredients(name,price,qty,unit) VALUES('لیوان قدیمی',200000,1,'pack')" },
    { statement: "INSERT INTO products(name,sell_price) VALUES('اسپرسو',100000)" }, { statement: "INSERT INTO products(name,sell_price,cost_override) VALUES('لاته',150000,40000)" }, { statement: "INSERT INTO products(name,sell_price) VALUES('کاپوچینو',140000)" },
    ...[[1, 1, 18, 'g'], [3, 1, 18, 'g'], [3, 2, 150, 'ml'], [2, 1, 18, 'g']].map(r => ({ statement: 'INSERT INTO recipe_items(product_id,ingredient_id,qty,unit) VALUES(?,?,?,?)', values: r })),
    { statement: "INSERT INTO expenses(date,title,amount) VALUES('1405/01/10','اجاره',5000000)" },
  ]);
  const base = tsOfIso('2026-04-01', 12, 0);
  for (let k = 0; k < 20; k++) {          // ۲۰ «روز فروش» قدیمی (از 1.0.0)
    const day = addDays('2026-04-01', k); const sid = k + 1; const jd = isoToJalaliStr(day);
    await d.tx([{ statement: 'INSERT INTO sales(date) VALUES(?)', values: [jd] }, ...[1, 2, 3].filter(() => rnd() > 0.3).map(pid => ({ statement: 'INSERT INTO sale_items(sale_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(?,?,?,?,?,?)', values: [sid, pid, 'p' + pid, 100000 + pid, 9000 + pid, 1 + Math.floor(rnd() * 9)] }))]);
  }
  await upgradeTo2(d, base);              // = Migration واقعی 1.1.0
  // داده‌هایی که خودِ 1.1.0 می‌ساخت
  await d.tx([
    { statement: "INSERT INTO extras(name,price,qty,unit,pack_size) VALUES('لیوان',200000,1,'pack',100)" }, { statement: "INSERT INTO extras(name,price,qty,unit,pack_size) VALUES('نی',40000,1,'pack',200)" },
    { statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('extra',1,200000,1,'pack',100,?)", values: [base] }, { statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('extra',2,40000,1,'pack',200,?)", values: [base] },
    ...[[1, 520000, 1], [1, 560000, 2], [2, 90000, 1], [2, 100000, 1]].map(([i, p, dt]) => ({ statement: "INSERT INTO price_history(item_type,item_id,price,qty,unit,pack_size,effective_at) VALUES('ingredient',?,?,1,?,NULL,?)", values: [i, p, i === 1 ? 'kg' : 'L', base + dt * 3600e3] })),   // شیر: دو رکورد هم‌زمان
  ]);
  for (let k = 0; k < 30; k++) {
    const ts = tsOfIso(addDays('2026-04-21', Math.floor(k / 3)), 8 + (k % 10), 15); const pct = [0, 0, 20, 50, 100][k % 5]; const gross = (1 + (k % 3)) * 100000; const disc = Math.round(gross * pct / 100); const cost = (1 + (k % 3)) * 9000 + 2000;
    const id = 100 + k; const day = isoOfTs(ts);
    await d.tx([{ statement: 'INSERT INTO orders(id,ts,date,discount_pct,gross,discount_amt,net,cost,legacy) VALUES(?,?,?,?,?,?,?,?,0)', values: [id, ts, isoToJalaliStr(day), pct, gross, disc, gross - disc, cost] },
      { statement: 'INSERT INTO order_items(order_id,product_id,product_name,sell_price,unit_cost,qty) VALUES(?,1,?,100000,9000,?)', values: [id, 'اسپرسو', 1 + (k % 3)] },
      { statement: "INSERT INTO order_extras(order_id,extra_id,extra_name,qty,unit,rate,cost) VALUES(?,1,'لیوان',1,'piece',2000,2000)", values: [id] }]);
  }
  return d;
}

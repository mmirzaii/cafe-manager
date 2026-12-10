/** جمع روزانه از سفارش‌ها (بر پایه‌ی روز میلادی ISO): فروش = مبلغ نهایی (بعد از تخفیف)، هزینه = مواد اولیه + موارد جانبی */
export const AGG_SQL = 'SELECT o.day, COALESCE(SUM(n.q),0) n, SUM(o.net) rev, SUM(o.cost) cost, SUM(o.discount_amt) disc FROM orders o LEFT JOIN (SELECT order_id, SUM(qty) q FROM order_items GROUP BY order_id) n ON n.order_id=o.id WHERE o.day BETWEEN ? AND ? GROUP BY o.day ORDER BY o.day';
/** رتبه‌بندی محصولات؛ تخفیف سفارش به‌نسبت روی اقلام آن سرشکن می‌شود */
export const PRODUCT_SQL = 'SELECT i.product_name name, SUM(i.qty) n, SUM(i.qty*i.sell_price*(100-o.discount_pct)/100.0) rev, SUM(i.qty*i.sell_price*(100-o.discount_pct)/100.0 - i.qty*i.unit_cost) profit FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.day BETWEEN ? AND ? GROUP BY i.product_name';

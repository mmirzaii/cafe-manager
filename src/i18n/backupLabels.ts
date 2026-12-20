// عنوان Sheetها و ستون‌های فایل Excel پشتیبان (قالب فایل، نه متن رابط). خروجی با زبان برنامه ساخته می‌شود،
// ولی هنگام بازیابی هر دو زبان (و نام فنی ستون‌ها) پذیرفته می‌شود؛ پس فایل نسخه 1.1.0 (فارسی) هم بازیابی می‌شود.
import { Lang } from './names';
type L = Record<Lang, string>;
export const INFO_SHEET: L = { fa: 'اطلاعات فایل', en: 'File info' };
export const INFO_NOTE: L = { fa: 'این فایل برای بازیابی در برنامه ساخته شده است. نام Sheetها و عنوان ستون‌ها را تغییر ندهید.', en: 'This file was created for restoring into the app. Do not rename the sheets or the column headers.' };
export const INFO_HEAD: [L, L] = [{ fa: 'کلید', en: 'Key' }, { fa: 'مقدار', en: 'Value' }];
export const INFO_NOTE_KEY: L = { fa: 'توضیح', en: 'Note' };
export const TABLE_LABELS: Record<string, L> = {
  ingredients: { fa: 'مواد اولیه', en: 'Ingredients' }, extras: { fa: 'موارد جانبی', en: 'Extras' }, price_history: { fa: 'تاریخچه قیمت', en: 'Price history' },
  products: { fa: 'محصولات', en: 'Products' }, recipe_items: { fa: 'دستور پخت', en: 'Recipes' }, orders: { fa: 'سفارشات', en: 'Orders' },
  order_items: { fa: 'اقلام سفارش', en: 'Order items' }, order_extras: { fa: 'موارد جانبی سفارش', en: 'Order extras' }, expenses: { fa: 'هزینه‌ها', en: 'Expenses' },
};
const ITEM = { id: { fa: 'شناسه', en: 'ID' }, name: { fa: 'نام', en: 'Name' }, price: { fa: 'قیمت خرید', en: 'Purchase price' }, qty: { fa: 'مقدار خرید', en: 'Purchase quantity' }, unit: { fa: 'واحد', en: 'Unit' },
  pack_size: { fa: 'تعداد داخل هر بسته', en: 'Units per pack' }, active: { fa: 'فعال (۱=بله)', en: 'Active (1=yes)' } };
export const COL_LABELS: Record<string, Record<string, L>> = {
  ingredients: ITEM, extras: ITEM,
  price_history: { id: ITEM.id, item_type: { fa: 'نوع (ingredient/extra)', en: 'Type (ingredient/extra)' }, item_id: { fa: 'شناسه آیتم', en: 'Item ID' }, price: ITEM.price, qty: ITEM.qty, unit: ITEM.unit, pack_size: ITEM.pack_size,
    effective_at: { fa: 'شروع اعتبار (میلی‌ثانیه)', en: 'Effective from (ms)' } },
  products: { id: ITEM.id, name: ITEM.name, sell_price: { fa: 'قیمت فروش', en: 'Selling price' }, cost_override: { fa: 'هزینه دستی', en: 'Manual cost' }, active: ITEM.active },
  recipe_items: { id: ITEM.id, product_id: { fa: 'شناسه محصول', en: 'Product ID' }, ingredient_id: { fa: 'شناسه ماده', en: 'Ingredient ID' }, qty: { fa: 'مقدار', en: 'Quantity' }, unit: ITEM.unit },
  orders: { id: ITEM.id, ts: { fa: 'زمان ثبت (میلی‌ثانیه)', en: 'Created at (ms)' }, date: { fa: 'تاریخ جلالی', en: 'Jalali date' }, day: { fa: 'روز (میلادی)', en: 'Day (Gregorian)' },
    discount_pct: { fa: 'درصد تخفیف', en: 'Discount %' }, gross: { fa: 'مبلغ اولیه', en: 'Subtotal' }, discount_amt: { fa: 'مبلغ تخفیف', en: 'Discount amount' }, net: { fa: 'مبلغ نهایی', en: 'Total' },
    cost: { fa: 'هزینه', en: 'Cost' }, legacy: { fa: 'قدیمی (۱=از نسخه ۱)', en: 'Legacy (1=from v1)' } },
  order_items: { id: ITEM.id, order_id: { fa: 'شناسه سفارش', en: 'Order ID' }, product_id: { fa: 'شناسه محصول', en: 'Product ID' }, product_name: { fa: 'نام محصول', en: 'Product name' },
    sell_price: { fa: 'قیمت فروش', en: 'Selling price' }, unit_cost: { fa: 'هزینه هر عدد', en: 'Cost per unit' }, qty: { fa: 'تعداد', en: 'Count' } },
  order_extras: { id: ITEM.id, order_id: { fa: 'شناسه سفارش', en: 'Order ID' }, extra_id: { fa: 'شناسه مورد جانبی', en: 'Extra ID' }, extra_name: ITEM.name, qty: { fa: 'مقدار', en: 'Quantity' },
    unit: ITEM.unit, rate: { fa: 'هزینه هر واحد', en: 'Cost per unit' }, cost: { fa: 'هزینه', en: 'Cost' } },
  expenses: { id: ITEM.id, date: { fa: 'تاریخ', en: 'Date' }, title: { fa: 'عنوان', en: 'Title' }, amount: { fa: 'مبلغ', en: 'Amount' } },
};
export const DISPLAY_COLS: Record<string, L> = { orders: { fa: 'تاریخ و ساعت (فقط نمایشی)', en: 'Date and time (display only)' }, price_history: { fa: 'زمان شروع اعتبار (فقط نمایشی)', en: 'Effective time (display only)' } };

/** عنوان‌های قدیمی ستون‌ها (که واحد پول در آن‌ها بود) برای خواندن فایل‌های Excel ساخته‌شده توسط نسخه‌های قبلی */
export const LABEL_ALIASES: Record<string, string[]> = { 'قیمت خرید': ['قیمت خرید (تومان)'], 'Purchase price': ['Purchase price (Toman)'] };

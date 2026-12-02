import { q } from './db'; import { ctxFromRows, CostCtx, Product } from './ctx';
export type { CostCtx, Product };
/** مواد اولیه و دستور پخت‌ها + تاریخچه قیمت‌ها؛ هزینه‌ی «ts» (پیش‌فرض: اکنون) با قیمت معتبر همان لحظه حساب می‌شود */
export async function loadCtx(ts = Date.now()): Promise<CostCtx> {
  return ctxFromRows({
    ps: await q('SELECT * FROM products WHERE active=1 ORDER BY name'),
    items: await q('SELECT r.*, i.name iname, i.price, i.qty iqty, i.unit iunit, i.pack_size ipack FROM recipe_items r JOIN ingredients i ON i.id=r.ingredient_id'),
    ings: await q('SELECT id,price,qty,unit,pack_size FROM ingredients'),
    histRows: await q('SELECT * FROM price_history ORDER BY effective_at,id'),
    extras: await q('SELECT * FROM extras WHERE active=1 ORDER BY name'),
  }, ts);
}
export const loadProducts = async (): Promise<Product[]> => (await loadCtx()).products;

// بخش خالص بارگذاری: ساخت «زمینه‌ی هزینه» (محصولات، تاریخچه‌ها) از ردیف‌های دیتابیس
import { Spec, U } from './units'; import { INTERNAL_DP } from './precision';
import { HistMap, RecipeLine, groupHistory, productCostAt } from './pricing';
export interface Product { id: number; name: string; sell_price: number; cost_override: number | null; active: number; calc: number; final: number; items: any[]; recipe: RecipeLine[]; missing: number[]; }
export interface CostCtx { products: Product[]; hist: HistMap; fb: Map<number, Spec>; extras: any[]; /** رقم اعشار ارز هنگام ساخت (برای گرد‌کردن هزینه‌ها) */ dp: number; }
export function ctxFromRows(r: { ps: any[]; items: any[]; ings: any[]; histRows: any[]; extras: any[] }, ts: number, dp = INTERNAL_DP): CostCtx {   // هزینه‌ی واحد با دقت داخلی نگه داشته می‌شود؛ گرد‌کردن به ارز فقط روی جمع‌های سفارش
  const hist = groupHistory(r.histRows);
  const fb = new Map<number, Spec>(r.ings.map(i => [i.id, { price: i.price, qty: i.qty, unit: i.unit as U, pack_size: i.pack_size }]));
  const products: Product[] = r.ps.map(p => {
    const its = r.items.filter(i => i.product_id === p.id); const recipe: RecipeLine[] = its.map(i => ({ ingredient_id: i.ingredient_id, qty: i.qty, unit: i.unit as U }));
    const { cost, missing } = productCostAt(recipe, hist, ts, fb, dp);
    return { ...p, items: its, recipe, calc: cost, missing, final: p.cost_override ?? cost };
  });
  return { products, hist, fb, extras: r.extras, dp };
}
/** هزینه‌ی یک واحد محصول در لحظه ts (هزینه‌ی دستی، اگر باشد، همیشه مقدم است) */
export const productCostFor = (ctx: CostCtx, p: { recipe: RecipeLine[]; cost_override: number | null; final: number }, ts: number) =>
  p.cost_override != null ? p.cost_override : productCostAt(p.recipe, ctx.hist, ts, ctx.fb, ctx.dp).cost;

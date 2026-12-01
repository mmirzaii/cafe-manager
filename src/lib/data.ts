import { q } from './db'; import { lineCost, U } from './units';
export interface Product { id: number; name: string; sell_price: number; cost_override: number | null; active: number; calc: number; final: number; items: any[]; }
export async function loadProducts(): Promise<Product[]> {
  const ps = await q('SELECT * FROM products WHERE active=1 ORDER BY name');
  const items = await q('SELECT r.*, i.name iname, i.price, i.qty iqty, i.unit iunit FROM recipe_items r JOIN ingredients i ON i.id=r.ingredient_id');
  return ps.map(p => {
    const its = items.filter(i => i.product_id === p.id);
    const calc = its.reduce((s, i) => s + lineCost({ price: i.price, qty: i.iqty, unit: i.iunit as U }, i.qty, i.unit as U), 0);
    return { ...p, items: its, calc, final: p.cost_override ?? calc };
  });
}

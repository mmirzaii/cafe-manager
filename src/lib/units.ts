// g: m=جرم v=حجم c=شمارشی (بسته و عدد با هم سازگار نیستند)
export const UNITS = {
  kg: { l: 'کیلوگرم', g: 'm', f: 1000 }, g: { l: 'گرم', g: 'm', f: 1 },
  L: { l: 'لیتر', g: 'v', f: 1000 }, ml: { l: 'میلی‌لیتر', g: 'v', f: 1 },
  pack: { l: 'بسته', g: 'c', f: 1 }, piece: { l: 'عدد', g: 'c', f: 1 },
} as const;
export type U = keyof typeof UNITS;
export const compatible = (a: U, b: U) => UNITS[a].g === UNITS[b].g && (UNITS[a].g !== 'c' || a === b);
export const compatibleUnits = (a: U) => (Object.keys(UNITS) as U[]).filter(u => compatible(a, u));
export const costPerBase = (price: number, qty: number, u: U) => price / (qty * UNITS[u].f);
export const lineCost = (ing: { price: number; qty: number; unit: U }, qty: number, u: U) =>
  Math.round(costPerBase(ing.price, ing.qty, ing.unit) * qty * UNITS[u].f);

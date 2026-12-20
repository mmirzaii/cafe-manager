// نمادهای ارزهایی که متن فارسی/عربی دارند (داده‌ی نمایش، نه متن رابط). «تومان» در فارسی «تومان» و در انگلیسی «Toman» است؛
// ریال در برنامه وجود ندارد. نمادهای لاتین (مثل $ و €) مستقیم در lib/currency.ts هستند.
import type { Lang } from './names';
export const CURRENCY_SYMBOLS: { IRT: Record<Lang, string>; AED: string } = { IRT: { fa: 'تومان', en: 'Toman' }, AED: 'د.إ' };

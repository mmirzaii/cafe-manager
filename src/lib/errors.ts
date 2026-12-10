/** خطای قابل ترجمه: کلید + پارامتر. متن نهایی هنگام نمایش و با زبان انتخاب‌شده ساخته می‌شود (i18n/index.ts ← errText).
 *  مقدار پارامتری که با «@» شروع شود، خودش یک کلید ترجمه است (مثلاً '@table.orders'). */
export class AppError extends Error {
  constructor(public key: string, public params: Record<string, string | number> = {}) { super(key); this.name = 'AppError'; }
}
export const fail = (key: string, params?: Record<string, string | number>): never => { throw new AppError(key, params); };

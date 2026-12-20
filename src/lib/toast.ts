// اعلان‌های کوتاه (toast): مدت نمایش و جایگزینی. موفقیت کوتاه و خودکار؛ خطا کمی بیشتر ولی باز هم خودکار؛ هیچ‌کدام تعامل را مسدود نمی‌کنند.
export type Tone = 'success' | 'error';
export const TOAST_MS: Record<Tone, number> = { success: 1800, error: 4000 };
export interface ToastState { id: number; message: string; tone: Tone; }
/** اعلان تازه، اعلان قبلی را جایگزین می‌کند (هیچ‌وقت صف یا انباشته نمی‌شود)؛ id جدید یعنی زمان‌سنج از نو شروع می‌شود */
export const nextToast = (prev: ToastState | null, message: string, tone: Tone): ToastState => ({ id: (prev?.id ?? 0) + 1, message, tone });

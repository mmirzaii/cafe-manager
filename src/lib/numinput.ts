// منطق خالص ورودی عددی با جداکننده سه‌رقمی (بدون وابستگی به React تا قابل تست باشد)
import { enDigits } from './fmt';
const MAX_INT_DIGITS = 15;
const isDigit = (c: string) => c >= '0' && c <= '9';
const isDec = (c: string) => c === '.' || c === '٫' || c === '/';

export interface Typed { text: string; caret: number; }

/** متن خام (هرچه کاربر تایپ کرده) → متن فرمت‌شده + جای جدید مکان‌نما */
/** maxDecimals: حداکثر رقم اعشار (مثلاً ۲ برای دلار؛ ۰ یعنی فقط صحیح — مثل تومان) */
export function formatTyping(raw: string, caret: number, decimal = false, maxDecimals?: number): Typed {
  if (maxDecimals === 0) decimal = false;
  const s = enDigits(raw);
  let sig = 0; let clean = ''; let seenDec = false; let cleanCaret = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; let keep = '';
    if (isDigit(c)) keep = c; else if (decimal && isDec(c) && !seenDec) { keep = '.'; seenDec = true; }
    if (keep) { clean += keep; if (i < caret) cleanCaret++; }
  }
  sig = cleanCaret;
  let [ip, fp] = clean.split('.') as [string, string | undefined];
  // حذف صفرهای ابتدایی (حداقل یک رقم می‌ماند)
  const stripped = ip.length - ip.replace(/^0+(?=\d)/, '').length; ip = ip.replace(/^0+(?=\d)/, '');
  if (clean.startsWith('.')) { ip = '0'; sig += 1; } else sig -= Math.min(stripped, sig);
  if (ip.length > MAX_INT_DIGITS) { const cut = ip.length - MAX_INT_DIGITS; ip = ip.slice(0, MAX_INT_DIGITS); sig = Math.min(sig, ip.length + (fp === undefined ? 0 : 1 + fp.length)); void cut; }
  if (fp !== undefined && maxDecimals !== undefined) fp = fp.slice(0, maxDecimals);
  const grouped = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const text = grouped + (fp !== undefined ? '.' + fp : '');
  // جای مکان‌نما: بعد از sig-امین کاراکتر معنادار (رقم یا ممیز)
  let pos = 0, seen = 0;
  if (sig > 0) for (pos = 0; pos < text.length; pos++) { if (text[pos] !== ',') seen++; if (seen === sig) { pos++; break; } }
  return { text, caret: Math.min(pos, text.length) };
}

/** مثل formatTyping ولی حذف یک «,» با Backspace را به حذف رقم قبل از آن تبدیل می‌کند */
export function handleEdit(prev: string, next: string, caret: number, decimal = false, maxDecimals?: number): Typed {
  if (next.length === prev.length - 1) {
    let i = 0; while (i < next.length && next[i] === prev[i]) i++;
    if (prev[i] === ',' && i > 0 && next === prev.slice(0, i) + prev.slice(i + 1)) {
      return formatTyping(next.slice(0, i - 1) + next.slice(i), i - 1, decimal, maxDecimals);
    }
  }
  return formatTyping(next, caret, decimal, maxDecimals);
}

/** مقدار ذخیره‌شده (عدد یا رشته) → متن نمایشی با جداکننده */
export const formatValue = (v: string | number | null | undefined, decimal = false, maxDecimals?: number) =>
  v === null || v === undefined || v === '' ? '' : formatTyping(String(v), String(v).length, decimal, maxDecimals).text;

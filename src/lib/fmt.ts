export const fa = (n: number) => Math.round(n || 0).toLocaleString('fa-IR');
export const faDec = (n: number) => (n || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
/** ارقام فارسی/عربی → انگلیسی (۱ به ۱، طول رشته عوض نمی‌شود) */
export const enDigits = (s: string) => s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
/** رشته (با ارقام فارسی/انگلیسی و جداکننده‌ها) → عدد؛ برای رشته‌ی خالی/نامعتبر NaN */
export const num = (s: string | number) => {
  const t = enDigits(String(s)).replace(/[٬,،\s]/g, '').replace(/[٫/]/g, '.');
  return t === '' ? NaN : Number(t);
};

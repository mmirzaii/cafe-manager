export const fa = (n: number) => Math.round(n || 0).toLocaleString('fa-IR');
export const faDec = (n: number) => (n || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
export const num = (s: string | number) => {
  const t = String(s).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g, '').replace('٫', '.');
  return parseFloat(t);
};

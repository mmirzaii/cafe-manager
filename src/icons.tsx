// آیکون‌های اختصاصی هم‌سبک با Lucide (خط‌دار 24×24، ضخامت 2، سر گرد)
import { SVGProps } from 'react';
type P = SVGProps<SVGSVGElement> & { size?: number | string };
const Base = ({ size = 24, strokeWidth = 2, children, ...rest }: P) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{children}</svg>);
/** دانه‌ی قهوه (مواد اولیه) */
export const CoffeeBean = (p: P) => (<Base {...p}>
  <path d="M7.6 4.9c3.5-2.5 8.3-1.2 10.8 2.5 2.7 4 1.7 9-1.8 11.5-3.6 2.6-8.4 1.4-10.9-2.4C3 12.6 4 7.5 7.6 4.9z" transform="rotate(35 12 12)" />
  <path d="M8.2 6.4c1.4 1.8.5 3.4-.4 4.6-1.1 1.5-1 3.1.5 4.4 1.2 1 2.9 1.4 4.6.9" transform="rotate(35 12 12) translate(2.2 0.3)" /></Base>);
/** لیوان قهوه‌ی بیرون‌بر (منو) */
export const TakeawayCup = (p: P) => (<Base {...p}>
  <path d="M6.2 8.5h11.6l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H9a1.6 1.6 0 0 1-1.6-1.4L6.2 8.5z" />
  <path d="M5 8.5h14M6 5.2h12a1 1 0 0 1 1 1v1.3H5V6.2a1 1 0 0 1 1-1z" />
  <path d="M7.1 14h9.8" /><path d="M10 5.2 10.6 3h2.8l.6 2.2" /></Base>);

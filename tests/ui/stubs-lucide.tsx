// جایگزین سبک lucide-react فقط برای تست رابط (بسته‌ی اصلی در این محیط نصب نیست). هر آیکون یک SVG ساده با نام آن است.
import { createElement } from 'react';
const mk = (name: string) => ({ size = 24, className = '', strokeWidth, ...r }: any) => createElement('svg', { width: size, height: size, viewBox: '0 0 24 24', className, 'data-icon': name, fill: 'none', stroke: 'currentColor', strokeWidth: 2, ...r }, createElement('circle', { cx: 12, cy: 12, r: 8 }));
export const Home = mk('Home'), BarChart3 = mk('BarChart3'), ShoppingCart = mk('ShoppingCart'), Settings = mk('Settings'), RotateCw = mk('RotateCw'), RotateCcw = mk('RotateCcw'), X = mk('X'), Plus = mk('Plus'), Minus = mk('Minus'),
  Search = mk('Search'), Trash2 = mk('Trash2'), ChevronRight = mk('ChevronRight'), ChevronLeft = mk('ChevronLeft'), AlertTriangle = mk('AlertTriangle'), CalendarDays = mk('CalendarDays'), Inbox = mk('Inbox'),
  Download = mk('Download'), Upload = mk('Upload'), CheckCircle2 = mk('CheckCircle2'), AlertCircle = mk('AlertCircle');
export const Check = mk('Check'); export const ChevronDown = mk('ChevronDown');
export const Clock = mk('Clock');

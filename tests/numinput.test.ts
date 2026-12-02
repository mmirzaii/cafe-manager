import test from 'node:test'; import assert from 'node:assert/strict';
import { formatTyping, handleEdit, formatValue } from '../src/lib/numinput';
import { num } from '../src/lib/fmt';

test('جداکننده سه‌رقمی', () => {
  assert.equal(formatTyping('1000000', 7).text, '1,000,000');
  assert.equal(formatTyping('999', 3).text, '999');
  assert.equal(formatTyping('1000', 4).text, '1,000');
  assert.equal(formatTyping('', 0).text, '');
});
test('ارقام فارسی و عربی', () => {
  assert.equal(formatTyping('۱۲۳۴۵۶۷', 7).text, '1,234,567');
  assert.equal(formatTyping('١٢٣٤', 4).text, '1,234');
});
test('مکان‌نما هنگام تایپ در انتها و وسط', () => {
  // تایپ رقم آخر: 999 → 9999 ، مکان‌نما باید انتها بماند
  let r = formatTyping('9,9999', 6); assert.equal(r.text, '99,999'); assert.equal(r.caret, 6);
  // تایپ در وسط: «1,000» ← کاربر بین 1 و , رقم 5 می‌نویسد
  r = formatTyping('15,000', 2); assert.equal(r.text, '15,000'); assert.equal(r.caret, 2);
  // رقم وسط یک عدد بزرگ: 1,234 → 1,2934 (بعد از 9 مکان‌نما)
  r = formatTyping('1,29,34'.replace(',34', '34'), 4); assert.equal(r.text, '12,934');
});
test('حذف با Backspace روی جداکننده، رقم قبلی را حذف می‌کند', () => {
  const r = handleEdit('1,000', '1000', 2); assert.equal(r.text, '0');   // رقم «1» حذف می‌شود، 000 → 0
  const r2 = handleEdit('12,345', '12345', 3); assert.equal(r2.text, '1,345'); assert.equal(r2.caret, 1);
});
test('حذف رقم معمولی', () => {
  const r = handleEdit('1,000', '1,00', 4); assert.equal(r.text, '100');
});
test('اعشار فقط در حالت decimal', () => {
  assert.equal(formatTyping('1.5', 3, false).text, '15');
  assert.equal(formatTyping('1.5', 3, true).text, '1.5');
  assert.equal(formatTyping('0.25', 4, true).text, '0.25');
  assert.equal(formatTyping('.5', 2, true).text, '0.5');
  assert.equal(formatTyping('۱٫۵', 3, true).text, '1.5');
  assert.equal(formatTyping('1.2.3', 5, true).text, '1.23');
  assert.equal(formatTyping('1234567.891', 11, true).text, '1,234,567.891');
});
test('صفرهای ابتدایی', () => {
  assert.equal(formatTyping('007', 3).text, '7');
  assert.equal(formatTyping('0', 1).text, '0');
  assert.equal(formatTyping('00', 2).text, '0');
});
test('حروف و نمادهای نامعتبر حذف می‌شوند', () => {
  assert.equal(formatTyping('12ab3-4', 7).text, '1,234');
});
test('مقدار ذخیره‌شده عدد واقعی است نه رشته‌ی فرمت‌شده', () => {
  assert.equal(num(formatTyping('1000000', 7).text), 1000000);
  assert.equal(num('۱,۲۳۴٫۵'), 1234.5);
  assert.equal(num('1,234,567'), 1234567);
  assert.ok(Number.isNaN(num('')));
  assert.equal(formatValue(1000000), '1,000,000');
  assert.equal(formatValue('1000000'), '1,000,000');
  assert.equal(formatValue('1,000,000'), '1,000,000');   // idempotent
  assert.equal(formatValue(0), '0');
  assert.equal(formatValue(null), '');
});

// عملیات فایل و اشتراک‌گذاری مخصوص پلتفرم (اندروید/وب)
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
const web = () => Capacitor.getPlatform() === 'web';
/** نوشتن در حافظه‌ی خصوصی برنامه (برای نسخه‌های ایمن). روی وب (فقط توسعه) کاری نمی‌کند */
export async function writePrivateFile(path: string, text: string) {
  if (web()) return;
  await Filesystem.writeFile({ path, data: text, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
}
/** تحویل فایل به کاربر: منوی اشتراک‌گذاری اندروید، یا دانلود در وب */
const toBase64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
export async function deliverFile(name: string, payload: { text: string } | { bytes: Uint8Array }) {
  if (web()) {
    const blob = 'text' in payload ? new Blob([payload.text]) : new Blob([payload.bytes as unknown as BlobPart]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return;
  }
  const f = 'text' in payload
    ? await Filesystem.writeFile({ path: name, data: payload.text, directory: Directory.Cache, encoding: Encoding.UTF8 })
    : await Filesystem.writeFile({ path: name, data: toBase64(payload.bytes), directory: Directory.Cache });
  await Share.share({ title: name, url: f.uri });
}

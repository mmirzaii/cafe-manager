export async function writePrivateFile(path: string, text: string) { await fetch('/api/safety', { method: 'POST', body: JSON.stringify({ path, text }) }); }
export async function deliverFile(name: string, payload: { text: string } | { bytes: Uint8Array }) {
  const r = await fetch('/api/deliver?name=' + encodeURIComponent(name), { method: 'POST', body: 'text' in payload ? payload.text : payload.bytes as any });
  if (!r.ok) throw new Error('deliver failed');   // مثل خطای واقعی ذخیره/اشتراک فایل
}

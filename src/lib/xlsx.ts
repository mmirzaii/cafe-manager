// خواندن/نوشتن ساده‌ی فایل Excel (.xlsx) با JSZip — بدون وابستگی به کتابخانه‌های سنگین.
// فقط همین نیاز پروژه را پوشش می‌دهد: چند Sheet از جنس «ردیف‌های متن/عدد»، RTL، سرستون پررنگ.
import JSZip from 'jszip'; import { fail } from './errors';
export type Cell = string | number | null;
export interface Sheet { name: string; rows: Cell[][]; widths?: number[]; }

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s: string) => s.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
export const colName = (i: number) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const colIndex = (letters: string) => letters.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const safeName = (n: string) => n.replace(/[\[\]:*?/\\]/g, ' ').slice(0, 31) || 'Sheet';

function sheetXml(sh: Sheet) {
  const cols = (sh.widths ?? []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const rows = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
    const ref = colName(ci) + (ri + 1);
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${ref}"${Number.isInteger(v) ? ' s="2"' : ''}><v>${v}</v></c>` : '';   // سبک «0» فقط برای صحیح‌ها؛ اعشاری‌ها گرد نمایش داده نشوند
    return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
  }).join('') + '</row>').join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${NS}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${rows}</sheetData></worksheet>`;
}
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

export async function writeXlsx(sheets: Sheet[], out: 'base64' | 'uint8array' = 'uint8array'): Promise<any> {
  const zip = new JSZip(); const names = sheets.map(s => safeName(s.name));
  if (new Set(names).size !== names.length) fail('backup.err.excelDupSheets');
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', STYLES);
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)));
  return zip.generateAsync({ type: out, compression: 'DEFLATE' });
}

const attrs = (s: string) => { const o: Record<string, string> = {}; s.replace(/([\w:.-]+)\s*=\s*"([^"]*)"/g, (_, k, v) => (o[k] = unesc(v), '')); return o; };
const texts = (xml: string) => { const out: string[] = []; xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').replace(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g, (_, t) => (out.push(unesc(t ?? '')), '')); return out.join(''); };

export async function readXlsx(data: ArrayBuffer | Uint8Array): Promise<Sheet[]> {
  let zip: JSZip; try { zip = await JSZip.loadAsync(data); } catch { fail('backup.err.excelInvalid'); }
  const rd = async (p: string) => { const f = zip.file(p); return f ? await f.async('string') : null; };
  const wb = await rd('xl/workbook.xml'); const rels = await rd('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) fail('backup.err.excelInvalid');
  const target: Record<string, string> = {};
  rels.replace(/<Relationship\b([^>]*?)\/?>/g, (_, a) => { const at = attrs(a); if (at.Id) target[at.Id] = at.Target; return ''; });
  const sst: string[] = []; const ssx = await rd('xl/sharedStrings.xml');
  if (ssx) ssx.replace(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g, (_, b) => (sst.push(texts(b ?? '')), ''));
  const sheets: Sheet[] = []; const list: { name: string; rid: string }[] = [];
  wb.replace(/<sheet\b([^>]*?)\/?>/g, (_, a) => { const at = attrs(a); list.push({ name: at.name, rid: at['r:id'] }); return ''; });
  for (const { name, rid } of list) {
    let t = target[rid]; if (!t) fail('backup.err.excelInvalid');
    t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    const xml = await rd(t); if (xml == null) fail('backup.err.excelInvalid');
    const rows: Cell[][] = [];
    xml.replace(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g, (_, ra, body) => {
      const rr = attrs(ra).r ? +attrs(ra).r - 1 : rows.length; const row: Cell[] = rows[rr] ?? (rows[rr] = []);
      (body ?? '').replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (__: string, ca: string, cb: string) => {
        const at = attrs(ca); const m = /^([A-Z]+)/.exec(at.r ?? ''); if (!m) return ''; const ci = colIndex(m[1]); const b = cb ?? ''; let v: Cell = null;
        const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(b)?.[1];
        if (at.t === 'inlineStr') v = texts(/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(b)?.[1] ?? '');
        else if (raw !== undefined) { const u = unesc(raw); v = at.t === 's' ? (sst[+u] ?? null) : at.t === 'str' ? u : at.t === 'b' ? (u === '1' ? 1 : 0) : at.t === 'e' ? null : (u === '' ? null : Number(u)); }
        if (typeof v === 'number' && !Number.isFinite(v)) v = null;
        row[ci] = v; return '';
      });
      return '';
    });
    for (let i = 0; i < rows.length; i++) rows[i] = rows[i] ?? [];
    sheets.push({ name, rows });
  }
  return sheets;
}

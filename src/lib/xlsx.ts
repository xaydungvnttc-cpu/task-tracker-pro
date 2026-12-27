/**
 * Tạo file Excel (.xlsx) thật ngay trên trình duyệt, không cần thư viện.
 * Bảng theo kiểu chuẩn của công ty: khung đen đủ ô, chữ đen Times New Roman, tiêu đề nền xanh nhạt CCDAE8,
 * có lọc, đóng băng tiêu đề, dòng tổng dùng SUBTOTAL nên lọc xong vẫn ra đúng tổng.
 */
export type ColType = "text" | "int" | "dec" | "pct" | "date";
export interface XlsxCol {
  header: string;
  type?: ColType;
  width?: number;
  total?: boolean;
}
export type Cell = string | number | null | undefined;

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
/** "2026-12-27" → số ngày của Excel, để lọc và sắp theo ngày được */
const serial = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000) + 25569;

const TYPES: ColType[] = ["text", "int", "dec", "pct", "date"];
const ALIGN: Record<ColType, string> = { text: "left", int: "right", dec: "right", pct: "right", date: "center" };
const NUMFMT: Record<ColType, number> = { text: 0, int: 3, dec: 164, pct: 165, date: 166 };

function stylesXml(): string {
  const xf = (font: number, fill: number, border: number, fmt: number, h: string) =>
    `<xf numFmtId="${fmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center" wrapText="1"/></xf>`;
  const side = (n: string, s: string) => `<${n} style="${s}"><color rgb="FF1A1A1A"/></${n}>`;
  const border = (top: string, bottom: string) => `<border>${side("left", "thin")}${side("right", "thin")}${side("top", top)}${side("bottom", bottom)}<diagonal/></border>`;
  const font = (size: number, bold: boolean) => `<font>${bold ? "<b/>" : ""}<sz val="${size}"/><color rgb="FF1A1A1A"/><name val="Times New Roman"/><family val="1"/></font>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.0"/><numFmt numFmtId="165" formatCode="0&quot;%&quot;"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3">${font(11, false)}${font(11, true)}${font(14, true)}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCCDAE8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="4"><border><left/><right/><top/><bottom/><diagonal/></border>${border("thin", "thin")}${border("medium", "medium")}${border("double", "medium")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${3 + TYPES.length * 2}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>${xf(1, 2, 2, 0, "center")}${TYPES.map((t) => xf(0, 0, 1, NUMFMT[t], ALIGN[t])).join("")}${TYPES.map((t) => xf(1, 0, 3, NUMFMT[t], ALIGN[t])).join("")}</cellXfs></styleSheet>`;
}

function sheetXml(title: string, note: string, cols: XlsxCol[], rows: Cell[][]): string {
  const head = 4;
  const first = head + 1;
  const last = head + Math.max(rows.length, 1);
  const end = colName(cols.length - 1);
  const str = (ref: string, s: number, v: string) => `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const body = (rows.length ? rows : [cols.map(() => null)]).map((r, i) => {
    const n = first + i;
    return `<row r="${n}">${cols
      .map((c, j) => {
        const type = c.type ?? "text";
        const s = 3 + TYPES.indexOf(type);
        const v = r[j];
        const ref = colName(j) + n;
        if (v === null || v === undefined || v === "") return `<c r="${ref}" s="${s}"/>`;
        if (type === "date") return `<c r="${ref}" s="${s}"><v>${serial(String(v))}</v></c>`;
        return typeof v === "number" ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : str(ref, s, v);
      })
      .join("")}</row>`;
  });
  const hasTotal = cols.some((c) => c.total);
  const total = hasTotal
    ? `<row r="${last + 1}">${cols
        .map((c, j) => {
          const s = 3 + TYPES.length + TYPES.indexOf(c.type ?? "text");
          const ref = colName(j) + (last + 1);
          if (c.total) {
            const sum = rows.reduce((a, r) => a + (typeof r[j] === "number" ? (r[j] as number) : 0), 0);
            return `<c r="${ref}" s="${s}"><f>SUBTOTAL(9,${colName(j)}${first}:${colName(j)}${last})</f><v>${sum}</v></c>`;
          }
          return j === 0 ? str(ref, s, "Tổng cộng") : `<c r="${ref}" s="${s}"/>`;
        })
        .join("")}</row>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${head}" topLeftCell="A${first}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? (c.type && c.type !== "text" ? 14 : 26)}" customWidth="1"/>`)
    .join("")}</cols><sheetData><row r="1" ht="24" customHeight="1">${str("A1", 1, title)}</row><row r="2">${str("A2", 0, note)}</row><row r="${head}" ht="30" customHeight="1">${cols.map((c, j) => str(colName(j) + head, 2, c.header)).join("")}</row>${body.join("")}${total}</sheetData><autoFilter ref="A${head}:${end}${last}"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P</oddFooter></headerFooter></worksheet>`;
}

/* ---------------- Đóng gói ZIP (không nén) ---------------- */

function crc32(b: Uint8Array): number {
  let c = ~0;
  for (let i = 0; i < b.length; i++) {
    c ^= b[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const header = (sig: number, fields: [number, 2 | 4][], name: Uint8Array) => {
    const b = new Uint8Array(4 + fields.reduce((s, f) => s + f[1], 0) + name.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, sig, true);
    let p = 4;
    for (const [n, size] of fields) {
      if (size === 2) v.setUint16(p, n, true);
      else v.setUint32(p, n, true);
      p += size;
    }
    b.set(name, p);
    return b;
  };
  for (const [name, text] of files) {
    const n = enc.encode(name);
    const d = enc.encode(text);
    const crc = crc32(d);
    // phiên bản, cờ UTF-8, không nén, giờ, ngày 01/01/2020, crc, cỡ nén, cỡ gốc, dài tên, dài phụ
    const common: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5021, 2], [crc, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    const local = header(0x04034b50, common, n);
    central.push(header(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]], n));
    parts.push(local, d);
    offset += local.length + d.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const endRec = header(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2]], new Uint8Array());
  const all = [...parts, ...central, endRec];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let p = 0;
  for (const a of all) {
    out.set(a, p);
    p += a.length;
  }
  return out;
}

export function buildXlsx(title: string, note: string, cols: XlsxCol[], rows: Cell[][]): Uint8Array<ArrayBuffer> {
  const X = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const ct = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zip([
    ["[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/></Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Du lieu" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'Du lieu'!$A$4:$${colName(cols.length - 1)}$${4 + Math.max(rows.length, 1)}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">'Du lieu'!$4:$4</definedName></definedNames></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", stylesXml()],
    ["xl/worksheets/sheet1.xml", sheetXml(title, note, cols, rows)],
  ]);
}

export function downloadXlsx(filename: string, title: string, note: string, cols: XlsxCol[], rows: Cell[][]) {
  const blob = new Blob([buildXlsx(title, note, cols, rows)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

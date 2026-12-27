import type { LinkItem } from "./types";

/**
 * Tệp tải lên lưu ngay trong cơ sở dữ liệu miễn phí của app (mỗi bản ghi tối đa 1 MB).
 * Ảnh tự thu nhỏ trước khi lưu, ví dụ ảnh điện thoại 5 MB còn khoảng 300 KB. Tệp khác quá 650 KB thì dán link Drive.
 */
export const FILE_PREFIX = "tep:";
const MAX_CHARS = 900_000; // độ dài data URL, khớp giới hạn trong firestore.rules
export const MAX_FILE_KB = 650;

export const isStored = (l: LinkItem) => l.url.startsWith(FILE_PREFIX);
/** Chỉ cho mở link web, chặn link dạng "javascript:" */
export const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(url) ? `https://${url}` : undefined);

const readAs = (f: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error("Không đọc được tệp"));
    r.readAsDataURL(f);
  });

async function shrinkImage(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const max of [1600, 1200, 900]) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", 0.78);
      if (out.length <= 600_000 || max === 900) return out;
    }
    throw new Error("Ảnh quá lớn");
  } catch {
    throw new Error(`Không đọc được ảnh ${f.name}. Anh chị chụp lại hoặc lưu dạng JPG`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Trả về data URL và dung lượng sau khi thu nhỏ */
export async function prepareFile(f: File): Promise<{ data: string; type: string; size: number }> {
  if (f.type.startsWith("image/") && f.type !== "image/svg+xml") {
    const data = await shrinkImage(f);
    return { data, type: "image/jpeg", size: Math.round((data.length - 23) * 0.75) };
  }
  if (f.size > MAX_FILE_KB * 1024) throw new Error(`${f.name} nặng quá ${MAX_FILE_KB} KB. Đưa tệp lên Google Drive rồi dán link vào đây`);
  const data = await readAs(f);
  if (data.length > MAX_CHARS) throw new Error(`${f.name} quá lớn, đưa lên Google Drive rồi dán link`);
  return { data, type: f.type || "application/octet-stream", size: f.size };
}

export type FileKind = "excel" | "word" | "pdf" | "image" | "link";
export function kindOf(l: LinkItem): FileKind {
  const s = `${l.label} ${l.url}`.toLowerCase();
  if (/\.xlsx?|\.csv|spreadsheets|bảng khối lượng/.test(s)) return "excel";
  if (/\.docx?|docs\.google\.com\/document/.test(s)) return "word";
  if (/\.pdf|\(pdf\)|scan/.test(s)) return "pdf";
  if (/\.(jpe?g|png|webp|heic)|photos\.google|ảnh/.test(s)) return "image";
  return "link";
}
export const KIND_LABEL: Record<FileKind, string> = { excel: "Bảng tính", word: "Văn bản", pdf: "PDF, bản scan", image: "Ảnh", link: "Link" };
export const formatSize = (n?: number) => (!n ? "Link" : n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

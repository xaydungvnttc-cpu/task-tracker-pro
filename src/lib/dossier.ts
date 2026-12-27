import { collectFiles, type FileRow } from "./collect-files";
import { diffDays } from "./dates";
import { plain } from "./text";
import type { Cost, Project, Task } from "./types";

/**
 * Danh mục hồ sơ, biểu mẫu mỗi dự án phải có: hồ sơ pháp lý, hợp đồng và 49 biểu mẫu Phần II của bộ TTC-BM-2026.
 * App tự nhận tệp đã có trong việc, hồ sơ dự án, chứng từ theo thứ tự:
 *   1. Tệp thêm thẳng ở dòng biểu mẫu (LinkItem.form)
 *   2. Mã biểu mẫu nằm trong tên tệp, ví dụ "DA01_CL03_015_20261105.pdf" → CL-03
 *   3. Từ khóa trong tên tệp, rồi trong tên việc, ví dụ việc "Báo cáo tuần 12 gửi Chủ đầu tư" → DP-02
 */

/** start = có từ lúc khởi công; run = có trong lúc thi công; week, month = mỗi kỳ một bản; end = khi kết thúc; event = chỉ khi phát sinh */
export type Need = "start" | "run" | "week" | "month" | "end" | "event";
export const NEED_LABEL: Record<Need, string> = { start: "Khi khởi công", run: "Trong thi công", week: "Hàng tuần", month: "Hàng tháng", end: "Khi kết thúc", event: "Khi phát sinh" };

export interface DossierItem {
  id: string; // mã biểu mẫu TTC, hoặc "pl-…" với hồ sơ không thuộc bộ biểu mẫu
  name: string;
  group: string;
  need: Need;
  /** Từ khóa viết không dấu */
  match?: RegExp;
}

const PL = "Pháp lý, hợp đồng";
const DP = "Điều phối dự án";
const KT = "Kỹ thuật, tiến độ";
const CP = "Chi phí, hợp đồng";
const CL = "Chất lượng";
const ME = "Cơ điện";
const AT = "An toàn";
const VP = "Văn phòng công trường";
export const DOSSIER_GROUPS = [PL, DP, KT, CP, CL, ME, AT, VP];

// Thứ tự quan trọng: tệp khớp dòng nào trước thì nhận dòng đó, nên dòng có từ khóa hẹp đặt trước dòng có từ khóa rộng
const rows: [string, string, string, Need, RegExp?][] = [
  ["CP-01", "Phiếu rà soát hợp đồng", CP, "event", /ra soat hop dong/],
  ["CP-09", "Biên bản thanh lý hợp đồng", CP, "end", /thanh ly hop dong/],
  ["CP-08", "Biên bản quyết toán hợp đồng đầu vào", CP, "end", /quyet toan/],
  ["CP-05", "Tổng hợp giá trị đề nghị thanh toán", CP, "month", /ho so thanh toan (dot|phan|chu dau tu)|de nghi thanh toan dot/],
  ["CP-04", "Kiểm tra hồ sơ thanh toán thầu phụ", CP, "run", /thanh toan (thau phu|coc)/],
  ["CP-02", "So sánh báo giá, đề xuất chọn", CP, "event", /so sanh bao gia|bao gia/],
  ["CP-03", "Ngân sách thi công và lãi gộp", CP, "start", /ngan sach thi cong/],
  ["CP-06", "Hồ sơ đề xuất phát sinh", CP, "event", /ho so (de xuat )?phat sinh/],
  ["CP-07", "Báo cáo chi phí tháng", CP, "month", /bao cao chi phi/],

  ["pl-gpxd", "Giấy phép xây dựng", PL, "start", /giay phep xay dung/],
  ["pl-baolanh", "Bảo lãnh thực hiện hợp đồng, tạm ứng", PL, "start", /bao lanh/],
  ["pl-baohiem", "Bảo hiểm công trình", PL, "start", /bao hiem/],
  ["pl-hdtp", "Hợp đồng thầu phụ, nhà cung cấp", PL, "run", /hop dong (thau phu|thue|cung cap|giao khoan)/],
  ["pl-phuluc", "Phụ lục hợp đồng", PL, "event", /phu luc/],
  ["pl-hopdong", "Hợp đồng thi công với Chủ đầu tư", PL, "start", /hop dong thi cong/],
  ["pl-banve", "Bản vẽ thi công được duyệt", PL, "start", /ban ve/],
  ["pl-tiendo", "Tiến độ thi công tổng thể", PL, "start", /tien do thi cong tong the|tien do tong/],
  ["pl-hoancong", "Hồ sơ hoàn công", PL, "end", /hoan cong/],

  ["DP-02", "Báo cáo tuần dự án", DP, "week", /bao cao tuan/],
  ["DP-03", "Báo cáo tháng dự án", DP, "month", /bao cao thang/],
  ["DP-01", "Phiếu giao việc", DP, "event", /phieu giao viec/],
  ["DP-04", "Công văn", DP, "event", /cong van/],
  ["DP-05", "Tờ trình xin ý kiến", DP, "event", /to trinh/],
  ["DP-06", "Báo cáo kết thúc dự án", DP, "end", /bao cao ket thuc/],

  ["KT-02", "Trình duyệt biện pháp, bản vẽ thi công", KT, "run", /bien phap/],
  ["KT-03", "Kế hoạch thi công tuần", KT, "week", /ke hoach thi cong/],
  ["KT-04", "Báo cáo ngày hiện trường", KT, "run", /bao cao ngay/],
  ["KT-01", "Phiếu yêu cầu làm rõ (RFI)", KT, "event", /\brfi\b|yeu cau lam ro/],
  ["KT-05", "Biên bản xác nhận khối lượng phát sinh", KT, "event", /khoi luong phat sinh/],
  ["KT-06", "Phiếu yêu cầu vật tư", KT, "month", /yeu cau vat tu|ke hoach vat tu/],
  ["KT-07", "Biên bản bàn giao mặt bằng", KT, "start", /ban giao mat bang/],
  ["KT-08", "Nhật ký thi công", KT, "run", /nhat ky/],

  ["CL-05", "Phiếu không phù hợp (NCR)", CL, "event", /\bncr\b/],
  ["CL-07", "Biên bản bàn giao công trình", CL, "end", /ban giao cong trinh/],
  ["CL-06", "Danh sách tồn tại", CL, "event", /danh sach ton tai/],
  ["CL-08", "Phiếu tiếp nhận, xử lý bảo hành", CL, "event", /bao hanh/],
  ["CL-02", "Phiếu yêu cầu nghiệm thu", CL, "run", /yeu cau nghiem thu/],
  ["CL-03", "Biên bản nghiệm thu nội bộ", CL, "run", /nghiem thu noi bo/],
  ["CL-01", "Kế hoạch kiểm tra, nghiệm thu (ITP)", CL, "start", /\bitp\b|ke hoach kiem tra, nghiem thu/],
  ["CL-04", "Trình duyệt vật liệu", CL, "run", /trinh duyet vat lieu/],
  ["pl-thinghiem", "Kết quả thí nghiệm", CL, "run", /thi nghiem|ep mau|sieu am|nen tinh/],
  ["pl-coq", "Chứng chỉ xuất xưởng, chất lượng (CO, CQ)", CL, "run", /co\/cq|chung chi/],
  ["pl-ntcdt", "Biên bản nghiệm thu với TVGS, Chủ đầu tư", CL, "run", /bien ban nghiem thu/],

  ["ME-01", "Va chạm phối hợp bản vẽ", ME, "event", /va cham/],
  ["ME-02", "Thử áp lực đường ống", ME, "event", /thu ap luc/],
  ["ME-03", "Đo cách điện, tiếp địa", ME, "event", /cach dien|tiep dia/],
  ["ME-04", "Chạy thử thiết bị", ME, "event", /chay thu/],
  ["ME-05", "Thiết bị giao hàng dài", ME, "event", /giao hang dai/],

  ["AT-01", "Đánh giá rủi ro công tác", AT, "start", /danh gia rui ro/],
  ["AT-05", "Báo cáo sự cố", AT, "event", /bao cao su co/],
  ["AT-04", "Biên bản vi phạm", AT, "event", /bien ban vi pham/],
  ["AT-06", "Kiểm tra thiết bị trước khi sử dụng", AT, "run", /kiem dinh|kiem tra thiet bi/],
  ["AT-02", "Giấy phép làm việc", AT, "event", /giay phep lam viec/],
  ["pl-hlat", "Danh sách huấn luyện an toàn", AT, "month", /huan luyen/],
  ["AT-03", "Kiểm tra an toàn hiện trường", AT, "month", /kiem tra an toan/],

  ["VP-01", "Biên bản họp", VP, "month", /bien ban hop|giao ban/],
  ["VP-02", "Phiếu nhập kho", VP, "run", /nhap kho/],
  ["VP-03", "Phiếu xuất kho", VP, "run", /xuat kho/],
  ["VP-04", "Biên bản kiểm kê", VP, "event", /kiem ke/],
  ["VP-05", "Giấy đề nghị tạm ứng", VP, "event", /tam ung/],
  ["VP-06", "Giấy đề nghị thanh toán, hoàn ứng", VP, "event", /hoan ung/],
  ["VP-07", "Phiếu chuyển giao tài liệu, bản vẽ", VP, "event", /chuyen giao tai lieu/],
];
export const DOSSIER: DossierItem[] = rows.map(([id, name, group, need, match]) => ({ id, name, group, need, match }));
export const isTtcForm = (id: string) => !id.startsWith("pl-");

// "CL-03", "CL03", "CL_03" trong tên tệp
const CODE = /(?:^|[^a-z])(dp|kt|cp|cl|me|at|vp)[-_ ]?(\d{2})(?!\d)/i;

/** Tệp này là hồ sơ nào; null nếu không nhận ra */
export function formOf(f: FileRow): string | null {
  if (f.link.form) return f.link.form;
  const label = f.link.label;
  const m = label.match(CODE);
  const id = m && `${m[1].toUpperCase()}-${m[2]}`;
  if (id && DOSSIER.some((d) => d.id === id)) return id;
  const find = (s: string) => DOSSIER.find((d) => d.match?.test(plain(s)))?.id ?? null;
  const byLabel = find(label);
  // Tên tệp chung chung ("File báo cáo đã gửi.pdf") thì xét tên việc; ảnh chụp và tài liệu đầu vào không tính là biểu mẫu của việc đó
  if (byLabel || f.kind !== "output" || /^anh /.test(plain(label))) return byLabel;
  return find(f.title);
}

const periodic = (id: string) => ["week", "month"].includes(DOSSIER.find((d) => d.id === id)?.need ?? "");

export type DossierState = "ok" | "partial" | "missing" | "later" | "event" | "skip";
export const DOSSIER_STATE_LABEL: Record<DossierState, string> = { ok: "Đủ", partial: "Chưa đủ kỳ", missing: "Thiếu", later: "Chưa tới lúc", event: "Khi phát sinh", skip: "Không áp dụng" };

export interface DossierRow {
  item: DossierItem;
  files: FileRow[];
  /** Số bản đã có: nhiều tệp trong một việc tính là một bản */
  have: number;
  /** Số bản cần có tới hôm nay */
  need: number;
  state: DossierState;
}

/** Số bản phải có tới hôm nay. Ví dụ khởi công được 100 ngày: báo cáo tuần cần 14 bản, báo cáo tháng cần 3 bản */
function needed(need: Need, p: Project, today: string): number {
  const days = p.startDate ? diffDays(today, p.startDate) : -1;
  const finished = p.status === "done";
  if (need === "end") return finished ? 1 : 0;
  if (days < 0 || need === "event") return 0;
  // Dự án đã bàn giao thì ngừng đếm kỳ báo cáo ở ngày bàn giao
  const run = finished && p.endDate && p.endDate < today ? diffDays(p.endDate, p.startDate!) : days;
  return need === "week" ? Math.floor(run / 7) : need === "month" ? Math.floor(run / 30.4) : need === "run" ? Number(days >= 30) : 1;
}

export function projectDossier(p: Project, tasks: Task[], costs: Cost[], today: string): { rows: DossierRow[]; required: number; ok: number; pct: number | null; lacking: DossierRow[] } {
  const byForm = new Map<string, FileRow[]>();
  for (const f of collectFiles(tasks.filter((t) => t.projectId === p.id), [p], costs.filter((c) => c.projectId === p.id))) {
    const id = formOf(f);
    if (!id) continue;
    // Tài liệu đầu vào hay được gắn lại ở nhiều việc: một bản vẽ gắn 50 việc vẫn là một bản, và không tính là báo cáo của một kỳ
    if (f.kind === "input" && (periodic(id) || byForm.get(id)?.some((x) => x.link.url === f.link.url && x.link.label === f.link.label))) continue;
    byForm.set(id, [...(byForm.get(id) ?? []), f]);
  }
  const rows = DOSSIER.map((item): DossierRow => {
    const files = byForm.get(item.id) ?? [];
    const have = new Set(files.map((f) => f.taskId ?? f.key)).size;
    const skip = !!p.skipForms?.includes(item.id);
    const need = skip ? 0 : needed(item.need, p, today);
    const state: DossierState = skip ? "skip" : need > 0 ? (have >= need ? "ok" : have ? "partial" : "missing") : have ? "ok" : item.need === "event" ? "event" : "later";
    return { item, files, have, need, state };
  });
  // DOSSIER xếp theo thứ tự nhận tệp; khi hiện thì xếp theo mã biểu mẫu, hồ sơ không có mã giữ thứ tự cũ
  rows.sort((a, b) => DOSSIER_GROUPS.indexOf(a.item.group) - DOSSIER_GROUPS.indexOf(b.item.group) || (isTtcForm(a.item.id) && isTtcForm(b.item.id) ? a.item.id.localeCompare(b.item.id) : Number(isTtcForm(b.item.id)) - Number(isTtcForm(a.item.id))));
  const required = rows.filter((r) => r.need > 0);
  const lacking = required.filter((r) => r.state !== "ok");
  const ok = required.length - lacking.length;
  return { rows, required: required.length, ok, pct: required.length ? Math.round((ok / required.length) * 100) : null, lacking };
}

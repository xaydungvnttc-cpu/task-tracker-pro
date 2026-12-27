import { addDays, diffDays } from "./dates";
import type { Comment, Cost, LinkItem, Project, Task } from "./types";

/**
 * Phần mẫu cho Chi phí, Giờ làm, Chờ duyệt. Ví dụ Phố Nối đã chi 90% ngân sách mà lắp dựng thép còn dở
 * → trang Tổng quan và Điều hành công ty báo "Đã chi 90% ngân sách, tiến độ mới …%".
 */
export const PLAN: Record<string, { contract: number; acceptedPct: number; budget: number; spentPct: number; about: string }> = {
  p1: { contract: 208e9, acceptedPct: 0.54, budget: 186e9, spentPct: 0.55, about: "Chung cư 18 tầng, 2 khối, 1 tầng hầm. TTC là tổng thầu phần thô, hoàn thiện và cơ điện." },
  p2: { contract: 74e9, acceptedPct: 0.68, budget: 68e9, spentPct: 0.9, about: "Nhà xưởng khung thép tiền chế 12.000 m², nền bê tông, đường nội bộ và hệ thống phòng cháy." },
  p3: { contract: 58.5e9, acceptedPct: 0.4, budget: 52e9, spentPct: 0.42, about: "Trường THCS 4 tầng, 30 phòng học, nhà đa năng. Thi công cạnh trường đang hoạt động." },
};

// Nội dung, nhóm, phần trong tổng chi, chứng từ
const ITEMS: [string, string, number, string][] = [
  ["Thép xây dựng đợt 1", "Vật tư", 9, "Hóa đơn thép đợt 1.pdf"],
  ["Bê tông thương phẩm phần móng", "Vật tư", 8, "Hóa đơn bê tông móng.pdf"],
  ["Thanh toán thầu phụ cọc đợt 1", "Thầu phụ", 11, "Hồ sơ thanh toán cọc.pdf"],
  ["Lương tổ đội nề, sắt tháng 1", "Nhân công", 6, "Bảng lương tổ đội.xlsx"],
  ["Thuê cẩu, xe bơm bê tông", "Máy thi công", 5, "Hợp đồng thuê cẩu.pdf"],
  ["Lán trại, điện nước tạm", "Chi phí chung", 2, "Phiếu chi lán trại.pdf"],
  ["Thép xây dựng đợt 2", "Vật tư", 10, "Hóa đơn thép đợt 2.pdf"],
  ["Thanh toán thầu phụ đợt 2", "Thầu phụ", 12, "Biên bản nghiệm thu đợt 2.pdf"],
  ["Lương tổ đội tháng gần nhất", "Nhân công", 7, "Bảng lương tổ đội.xlsx"],
  ["Cốp pha, giàn giáo", "Vật tư", 6, "Phiếu nhập kho cốp pha.pdf"],
  ["Thí nghiệm vật liệu, kiểm định", "Chi phí chung", 1.5, "Hóa đơn thí nghiệm.pdf"],
  ["Bảo hiểm, bảo lãnh hợp đồng", "Chi phí chung", 2.5, "Chứng thư bảo lãnh.pdf"],
  ["Thuê vận thăng, máy phát điện", "Máy thi công", 4, ""],
  ["Bê tông thương phẩm đợt 2", "Vật tư", 8, "Hóa đơn bê tông đợt 2.pdf"],
  ["Tạm ứng thầu phụ cơ điện", "Thầu phụ", 6, "Phiếu chi tạm ứng.pdf"],
  ["Bảo hộ, biển báo, lưới an toàn", "Khác", 2, ""],
];
const NOTES = ["Làm tại hiện trường", "Kiểm tra bản vẽ, hồ sơ", "Phối hợp TVGS", "Họp tổ đội", "Lập hồ sơ", ""];
const REVIEW = ["Đo kiểm tra độ phẳng sàn tầng 4 khối A", "Đối chiếu khối lượng thầu phụ xây tô tháng này", "Nghiệm thu lồng thép cọc đợt 2", "Theo dõi thép tồn kho, đề xuất điều chuyển"];

// Hồ sơ chung mẫu: tên tệp có mã biểu mẫu để app tự nhận. Mỗi dự án cố ý thiếu vài loại để thấy cách app báo thiếu
const DOCS: [string, string][] = [
  ["Hợp đồng thi công (scan).pdf", ""],
  ["Tiến độ thi công tổng thể.xlsx", ""],
  ["Giấy phép xây dựng.pdf", ""],
  ["Bản vẽ thi công được duyệt.pdf", ""],
  ["Bảo lãnh thực hiện hợp đồng.pdf", "p3"],
  ["Bảo hiểm công trình.pdf", ""],
  ["CP-03 Ngân sách thi công và lãi gộp.xlsx", ""],
  ["KT-07 Biên bản bàn giao mặt bằng.pdf", ""],
  ["CL-01 Kế hoạch kiểm tra, nghiệm thu.pdf", "p2"],
  ["AT-01 Đánh giá rủi ro công tác.pdf", ""],
  ["Hợp đồng thầu phụ phần cọc, móng.pdf", ""],
  ["CL-02 Phiếu yêu cầu nghiệm thu.pdf", ""],
  ["CL-03 Biên bản nghiệm thu nội bộ.pdf", "p2"],
  ["CL-04 Trình duyệt vật liệu.pdf", ""],
  ["KT-04 Báo cáo ngày hiện trường.pdf", ""],
  ["KT-08 Nhật ký thi công.pdf", ""],
  ["AT-06 Kiểm tra thiết bị trước khi sử dụng.pdf", "p1"],
];
export const sampleDocs = (key: string, p: Project, by: string): LinkItem[] =>
  DOCS.filter(([, lack]) => lack !== key).map(([label]) => ({ label, url: label.endsWith("xlsx") ? "https://docs.google.com/spreadsheets/" : "https://drive.google.com/", by, at: `${p.startDate}T03:15:00.000Z` }));

/** Khoản chi và các đợt nghiệm thu, thanh toán mẫu, rải từ ngày khởi công của dự án tới hôm nay. key: "p1", "p2", "p3" */
export function sampleMoney(key: string, p: Project, today: string, by: string): Cost[] {
  const plan = PLAN[key];
  if (!plan || !p.startDate) return [];
  const iso = (day: string) => `${day}T03:15:00.000Z`;
  const round = (n: number) => Math.round(n / 1e5) * 1e5;
  const span = diffDays(today, p.startDate) - 12;
  const total = ITEMS.reduce((s, x) => s + x[2], 0);
  const costs = ITEMS.map(([title, category, part, doc], i): Cost => {
    const date = addDays(p.startDate!, 10 + Math.round((span * i) / (ITEMS.length - 1)));
    return { id: `${key}-cp${i}`, projectId: p.id, date, title, category, amount: round((plan.budget * plan.spentPct * part) / total), receipts: doc ? [{ label: doc, url: "https://drive.google.com/", by, at: iso(date) }] : [], createdBy: by, createdAt: iso(date) };
  });
  // Nghiệm thu mỗi tháng một đợt, tiền về sau khoảng 25 ngày, Chủ đầu tư giữ lại 5% bảo hành; đợt gần nhất chưa thu
  const n = Math.max(1, Math.floor(diffDays(today, p.startDate) / 30.4) - 1);
  const incomes = Array.from({ length: n }, (_, i): Cost => {
    const date = addDays(p.startDate!, Math.round(30.4 * (i + 2)) - 5);
    const amount = round((plan.contract * plan.acceptedPct) / n);
    const paidAt = addDays(date, 25);
    const paid = paidAt <= today;
    return { id: `${key}-nt${i}`, flow: "in", projectId: p.id, date, title: `Đợt ${i + 1}`, category: "Nghiệm thu", amount, collected: paid ? round(amount * 0.95) : 0, collectedAt: paid ? paidAt : null, receipts: [], createdBy: by, createdAt: iso(date) };
  });
  return [...costs, ...incomes];
}

export function enrichSeed(today: string, projects: Project[], tasks: Task[]): { projects: Project[]; tasks: Task[]; costs: Cost[] } {
  const iso = (day: string, h: number) => `${day}T${String(h).padStart(2, "0")}:15:00.000Z`;
  const drive = (label: string) => ({ label, url: "https://drive.google.com/", by: "u5", at: iso(today, 1) });

  const costs = projects.flatMap((p) => sampleMoney(p.id, p, today, "u5"));

  const out = tasks.map((t): Task => {
    const h = [...t.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const next: Task = { ...t, estimateHours: 8 * (1 + (h % 5)), needApproval: t.status !== "done" };
    const recent = t.completedAt && diffDays(today, t.completedAt.slice(0, 10)) <= 90;
    if (t.assigneeId && (t.status === "in_progress" || (t.status === "done" && recent))) {
      const lastDay = t.status === "done" ? t.completedAt!.slice(0, 10) : today;
      const n = 1 + (h % 3);
      const logs = Array.from({ length: n }, (_, k): Comment => {
        const date = addDays(lastDay, -k * 2 - (t.status === "done" ? 0 : 1));
        return { id: `${t.id}-g${k}`, userId: t.assigneeId!, kind: "time", hours: 2 + ((h + k * 3) % 11) / 2, date, text: NOTES[(h + k) % NOTES.length], createdAt: iso(date, 10) };
      });
      next.comments = [...logs, ...t.comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    if (REVIEW.includes(t.title)) {
      const label = "Biên bản, ảnh hiện trường.pdf";
      next.status = "review";
      next.createdBy = "u1";
      next.checklist = t.checklist.map((c) => ({ ...c, done: true }));
      next.outputLinks = [drive(label)];
      next.comments = [...next.comments, { id: `${t.id}-nop`, userId: t.assigneeId!, kind: "submit", text: "Đã làm xong, đề nghị duyệt", createdAt: iso(addDays(today, -1), 9) }];
    }
    return next;
  });

  return {
    projects: projects.map((p) => ({ ...p, budget: PLAN[p.id]?.budget, contractValue: PLAN[p.id]?.contract, description: PLAN[p.id]?.about, links: sampleDocs(p.id, p, "u5") })),
    tasks: out,
    costs,
  };
}

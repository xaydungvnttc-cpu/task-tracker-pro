import { addDays, diffDays } from "./dates";
import type { Comment, Cost, Project, Task } from "./types";

/**
 * Phần mẫu cho Chi phí, Giờ làm, Chờ duyệt. Ví dụ Phố Nối đã chi 90% ngân sách mà lắp dựng thép còn dở
 * → trang Tổng quan và Điều hành công ty báo "Đã chi 90% ngân sách, tiến độ mới …%".
 */
const PLAN: Record<string, { budget: number; spentPct: number; about: string }> = {
  p1: { budget: 186e9, spentPct: 0.55, about: "Chung cư 18 tầng, 2 khối, 1 tầng hầm. TTC là tổng thầu phần thô, hoàn thiện và cơ điện." },
  p2: { budget: 68e9, spentPct: 0.9, about: "Nhà xưởng khung thép tiền chế 12.000 m², nền bê tông, đường nội bộ và hệ thống phòng cháy." },
  p3: { budget: 52e9, spentPct: 0.21, about: "Trường THCS 4 tầng, 30 phòng học, nhà đa năng. Thi công cạnh trường đang hoạt động." },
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

export function enrichSeed(today: string, projects: Project[], tasks: Task[]): { projects: Project[]; tasks: Task[]; costs: Cost[] } {
  const iso = (day: string, h: number) => `${day}T${String(h).padStart(2, "0")}:15:00.000Z`;
  const drive = (label: string) => ({ label, url: "https://drive.google.com/", by: "u5", at: iso(today, 1) });

  const costs: Cost[] = projects.flatMap((p) => {
    const plan = PLAN[p.id];
    if (!plan || !p.startDate) return [];
    const span = diffDays(today, p.startDate) - 12;
    const sum = ITEMS.reduce((s, x) => s + x[2], 0);
    return ITEMS.map(([title, category, part, doc], i) => {
      const date = addDays(p.startDate!, 10 + Math.round((span * i) / (ITEMS.length - 1)));
      return { id: `${p.id}-cp${i}`, projectId: p.id, date, title, category, amount: Math.round((plan.budget * plan.spentPct * part) / sum / 1e5) * 1e5, receipts: doc ? [{ ...drive(doc), at: iso(date, 3) }] : [], createdBy: "u5", createdAt: iso(date, 3) };
    });
  });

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
    projects: projects.map((p) => ({ ...p, budget: PLAN[p.id]?.budget, description: PLAN[p.id]?.about, links: [{ ...drive("Hợp đồng thi công (scan).pdf"), at: iso(p.startDate ?? today, 2) }, { label: "Tiến độ thi công tổng thể.xlsx", url: "https://docs.google.com/spreadsheets/", by: "u3", at: iso(p.startDate ?? today, 4) }] })),
    tasks: out,
    costs,
  };
}

import { addDays } from "./dates";
import { PROCESS_TEMPLATES } from "./templates";
import { newId } from "./tasks";
import type { Project, ProjectTemplate, Task } from "./types";

const KT = "Kỹ thuật thi công";
const VT = "Kế hoạch - Vật tư";
const QS = "Hợp đồng - Thanh toán (QS)";
const HSE = "An toàn - Chất lượng (HSE, QA/QC)";
const CH = "Ban Chỉ huy công trường";
const steps = (id: string) => PROCESS_TEMPLATES.find((p) => p.id === id)?.steps;

/** Mẫu dự án có sẵn của TTC. Số ngày tính từ ngày khởi công, tạo dự án xong sửa lại được từng việc, từng mốc */
export const BUILTIN_TEMPLATES: ProjectTemplate[] = [
  {
    id: "co-san-nha-xuong",
    name: "Nhà xưởng khung thép",
    description: "Xưởng tiền chế 5.000 đến 15.000 m², khoảng 6 tháng",
    milestones: [{ name: "Bàn giao mặt bằng, chuẩn bị", day: 15 }, { name: "Xong móng, bu lông neo", day: 55 }, { name: "Lắp dựng xong khung thép", day: 105 }, { name: "Lợp mái, bao che", day: 135 }, { name: "Hoàn thiện, bàn giao", day: 180 }],
    tasks: [
      { title: "Lập tiến độ thi công tổng thể", department: CH, startDay: 0, endDay: 7, hours: 24, important: true },
      { title: "Kế hoạch an toàn, rào chắn, biển báo", department: HSE, startDay: 2, endDay: 10, hours: 16, important: true, steps: steps("safety") },
      { title: "Định vị tim trục, cao độ", department: KT, startDay: 8, endDay: 14, hours: 16 },
      { title: "Đào đất, thi công móng cột", department: KT, startDay: 16, endDay: 45, hours: 160, important: true },
      { title: "Nghiệm thu cốt thép, bu lông neo", department: KT, startDay: 40, endDay: 50, hours: 24, important: true, steps: steps("rebar") },
      { title: "Đặt hàng, duyệt bản vẽ kết cấu thép", department: VT, startDay: 10, endDay: 40, hours: 40, important: true },
      { title: "Lắp dựng cột, kèo thép", department: KT, startDay: 60, endDay: 100, hours: 240, important: true },
      { title: "Hồ sơ thanh toán đợt 1", department: QS, startDay: 55, endDay: 65, hours: 24, important: true, steps: steps("payment") },
      { title: "Lợp mái, xà gồ, tôn vách", department: KT, startDay: 106, endDay: 135, hours: 160 },
      { title: "Đổ bê tông nền xưởng", department: KT, startDay: 120, endDay: 145, hours: 120, important: true, steps: steps("concrete") },
      { title: "Hoàn công, nghiệm thu, bàn giao", department: CH, startDay: 165, endDay: 180, hours: 60, important: true },
    ],
  },
  {
    id: "co-san-cao-tang",
    name: "Nhà cao tầng phần thô",
    description: "Móng, hầm và khung bê tông cốt thép, khoảng 12 tháng",
    milestones: [{ name: "Cọc thử, thí nghiệm nén tĩnh", day: 30 }, { name: "Xong cọc đại trà", day: 90 }, { name: "Xong móng, tầng hầm", day: 160 }, { name: "Xong phần thô nửa số tầng", day: 260 }, { name: "Cất nóc", day: 350 }],
    tasks: [
      { title: "Lập tiến độ, biện pháp thi công tổng thể", department: CH, startDay: 0, endDay: 14, hours: 60, important: true },
      { title: "Quan trắc công trình lân cận trước khi thi công", department: KT, startDay: 3, endDay: 15, hours: 24, important: true },
      { title: "Thi công cọc thử, nén tĩnh", department: KT, startDay: 10, endDay: 30, hours: 80, important: true },
      { title: "Thi công cọc đại trà", department: KT, startDay: 31, endDay: 88, hours: 320, important: true },
      { title: "Đặt hàng thép móng", department: VT, startDay: 60, endDay: 80, hours: 16, important: true, steps: steps("material") },
      { title: "Đào đất, chống vách hố móng", department: KT, startDay: 91, endDay: 120, hours: 200, important: true },
      { title: "Đổ bê tông đài móng, sàn hầm", department: KT, startDay: 121, endDay: 158, hours: 240, important: true, steps: steps("concrete") },
      { title: "Hồ sơ thanh toán phần ngầm", department: QS, startDay: 160, endDay: 172, hours: 32, important: true, steps: steps("payment") },
      { title: "Kiểm định cẩu tháp, vận thăng", department: HSE, startDay: 150, endDay: 162, hours: 16, important: true },
      { title: "Thi công khung sàn nửa dưới", department: KT, startDay: 161, endDay: 258, hours: 600, important: true },
      { title: "Thi công khung sàn nửa trên, cất nóc", department: KT, startDay: 261, endDay: 350, hours: 600, important: true },
    ],
  },
  {
    id: "co-san-cai-tao",
    name: "Cải tạo, sửa chữa",
    description: "Cải tạo văn phòng, trường học, nhà điều hành, khoảng 2 tháng",
    milestones: [{ name: "Khảo sát, chốt phương án", day: 10 }, { name: "Tháo dỡ xong", day: 20 }, { name: "Xong phần thô, cơ điện", day: 40 }, { name: "Hoàn thiện, bàn giao", day: 60 }],
    tasks: [
      { title: "Khảo sát hiện trạng, chụp ảnh", department: KT, startDay: 0, endDay: 3, hours: 12, important: true },
      { title: "Lấy báo giá 3 nhà cung cấp", department: VT, startDay: 2, endDay: 9, hours: 12 },
      { title: "Chốt dự toán, ký phụ lục", department: QS, startDay: 4, endDay: 10, hours: 16, important: true },
      { title: "Che chắn, tháo dỡ, dọn phế thải", department: KT, startDay: 11, endDay: 20, hours: 80 },
      { title: "Xây, trát, chống thấm", department: KT, startDay: 21, endDay: 35, hours: 120, important: true },
      { title: "Lắp đặt điện, nước, mạng", department: KT, startDay: 24, endDay: 40, hours: 96 },
      { title: "Sơn, lát sàn, lắp cửa", department: KT, startDay: 41, endDay: 55, hours: 120 },
      { title: "Nghiệm thu, bàn giao, quyết toán", department: CH, startDay: 55, endDay: 60, hours: 24, important: true, steps: steps("payment") },
    ],
  },
];

/** Tạo mốc và việc cho dự án mới. Việc chưa có người làm, GĐDA vào giao sau; mặc định phải duyệt khi xong */
export function applyTemplate(tpl: ProjectTemplate, project: Project, startDate: string, createdBy: string): { project: Project; tasks: Task[] } {
  const milestones = tpl.milestones.map((m) => ({ id: newId(), name: m.name, plannedDate: addDays(startDate, m.day), actualDate: null }));
  return {
    project: { ...project, startDate, endDate: milestones[milestones.length - 1]?.plannedDate ?? project.endDate, milestones },
    tasks: tpl.tasks.map((t) => ({
      id: newId(),
      title: t.title,
      projectId: project.id,
      description: "",
      assigneeId: null,
      watcherIds: [],
      department: t.department,
      important: !!t.important,
      urgent: false,
      timeType: "multi" as const,
      startDate: addDays(startDate, t.startDay),
      dueDate: addDays(startDate, t.endDay),
      status: "todo" as const,
      checklist: (t.steps ?? []).map((text) => ({ id: newId(), text, done: false })),
      inputLinks: [],
      outputLinks: [],
      requireOutput: true,
      needApproval: true,
      estimateHours: t.hours ?? null,
      recurrence: null,
      recurrenceSpawned: false,
      comments: [],
      completedAt: null,
      createdBy,
      createdAt: "",
      updatedAt: "",
    })),
  };
}

/** Lưu một dự án đang chạy thành mẫu: giữ mốc, tên việc, các bước, số ngày; bỏ người làm và kết quả */
export function templateFromProject(p: Project, tasks: Task[], createdBy: string, diff: (a: string, b: string) => number): ProjectTemplate | null {
  if (!p.startDate) return null;
  const start = p.startDate;
  return {
    id: newId(),
    name: p.name,
    description: `Lưu từ dự án ${p.code}`,
    milestones: p.milestones.map((m) => ({ name: m.name, day: Math.max(0, diff(m.plannedDate, start)) })),
    tasks: tasks
      .filter((t) => t.projectId === p.id && t.dueDate && !t.recurrence)
      .slice(0, 300)
      .map((t) => ({ title: t.title, department: t.department, startDay: Math.max(0, diff(t.startDate ?? t.dueDate!, start)), endDay: Math.max(0, diff(t.dueDate!, start)), hours: t.estimateHours ?? undefined, important: t.important, steps: t.checklist.map((c) => c.text) })),
    createdBy,
  };
}

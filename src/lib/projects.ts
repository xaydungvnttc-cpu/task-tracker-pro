import { addDays, diffDays } from "./dates";
import { isOverdue, progressOf } from "./tasks";
import type { Cost, Milestone, Project, Task, User } from "./types";

/** Trang khác ghi tên mục vào đây rồi mở dự án, trang dự án mở thẳng mục đó */
export const PROJECT_TAB_KEY = "ttc-muc-du-an";

export type Health = "green" | "yellow" | "red";

export const HEALTH_LABEL: Record<Health, string> = { green: "Bình thường", yellow: "Cần chú ý", red: "Báo động" };

/** Mốc chậm bao nhiêu ngày: đã xong thì so ngày thực tế, chưa xong mà quá ngày dự kiến thì tính tới hôm nay */
export function milestoneDelay(m: Milestone, today: string): number {
  if (m.actualDate) return Math.max(0, diffDays(m.actualDate, m.plannedDate));
  return m.plannedDate < today ? diffDays(today, m.plannedDate) : 0;
}

/** Một giai đoạn = khoảng từ mốc trước tới mốc này. Việc thuộc giai đoạn nào thì tính theo hạn chót */
export interface Phase {
  milestone: Milestone;
  from: string | null;
  to: string;
  tasks: Task[];
  done: number;
  overdue: number;
  state: "done" | "current" | "next";
}

export function projectPhases(p: Project, projectTasks: Task[], today: string): Phase[] {
  const ms = [...p.milestones].filter((m) => m.plannedDate).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));
  const current = ms.find((m) => !m.actualDate);
  return ms.map((m, i) => {
    const from = i ? addDays(ms[i - 1].plannedDate, 1) : null;
    const last = i === ms.length - 1;
    const tasks = projectTasks.filter((t) => {
      const d = t.dueDate ?? (t.completedAt?.slice(0, 10) || null);
      if (!d) return m === (current ?? ms[ms.length - 1]); // việc không hạn nằm ở giai đoạn đang làm
      return (!from || d >= from) && (last || d <= m.plannedDate);
    });
    return {
      milestone: m,
      from,
      to: m.plannedDate,
      tasks,
      done: tasks.filter((t) => t.status === "done").length,
      overdue: tasks.filter((t) => isOverdue(t, today)).length,
      state: m.actualDate ? "done" : m === current ? "current" : "next",
    };
  });
}

export type Schedule = "late" | "ontime" | "early" | "prepare" | "done";
export const SCHEDULE_LABEL: Record<Schedule, string> = { late: "Chậm lịch", ontime: "Đúng lịch", early: "Sớm lịch", prepare: "Chuẩn bị", done: "Đã bàn giao" };

/**
 * Tiến độ thực tế so với mức cần đạt hôm nay.
 * - Cần đạt = số ngày đã qua / tổng số ngày hợp đồng.
 * - Thực tế = các mốc đã xong (mốc dài ngày nặng hơn) + phần việc đã làm của giai đoạn đang chạy.
 * Ví dụ hợp đồng 100 ngày, mốc 1 ở ngày 40 đã xong, giai đoạn 2 (ngày 41-100) làm được 50% → 40 + 60 x 50% = 70%.
 */
export function projectSchedule(p: Project, projectTasks: Task[], today: string): { progress: number; expected: number; schedule: Schedule } {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const ms = projectPhases(p, projectTasks, today);
  const start = p.startDate;
  const end = p.endDate ?? ms[ms.length - 1]?.to ?? null;
  const avg = (ts: Task[]) => (ts.length ? ts.reduce((s, t) => s + progressOf(t), 0) / ts.length : 0);
  const total = start && end ? Math.max(1, diffDays(end, start)) : 0;
  const expected = start && total ? clamp((diffDays(today, start) / total) * 100) : 0;
  let progress = avg(projectTasks);
  if (start && ms.length >= 2) {
    let prev = start;
    let sum = 0;
    let all = 0;
    for (const f of ms) {
      const w = Math.max(0, diffDays(f.to, prev));
      sum += w * (f.state === "done" ? 1 : f.state === "current" ? avg(f.tasks) / 100 : 0);
      all += w;
      prev = f.to;
    }
    progress = all ? (sum / all) * 100 : progress;
  }
  progress = p.status === "done" ? 100 : clamp(progress);
  const lateMilestone = ms.some((f) => !f.milestone.actualDate && f.to < today);
  const schedule: Schedule =
    p.status === "done" ? "done" : start && start > today ? "prepare" : lateMilestone || progress < expected - 10 ? "late" : progress > expected + 5 ? "early" : "ontime";
  return { progress, expected, schedule };
}

export interface ProjectHealth {
  expected: number; // % cần đạt tới hôm nay
  schedule: Schedule;
  spent: number; // đồng
  budgetPct: number | null; // % ngân sách đã chi
  project: Project;
  total: number;
  done: number;
  open: number;
  overdue: number;
  overdueImportant: number;
  directivesOpen: number;
  /** Chậm lớn nhất trong các mốc chưa xong hoặc vừa xong trễ */
  delayDays: number;
  nextMilestone: Milestone | null;
  progress: number; // % khối lượng theo mốc hợp đồng
  health: Health;
  reasons: string[];
}

/**
 * Đèn dự án. Ví dụ: mốc "Cất nóc" quá 10 ngày chưa xong → đỏ; có 2 việc quá hạn trên 40 việc đang mở → vàng.
 * Đỏ: mốc chậm trên 7 ngày, hoặc việc quá hạn từ 20% việc đang mở, hoặc từ 10 việc quan trọng quá hạn.
 * Vàng: có mốc chậm hoặc có việc quá hạn.
 */
export function projectHealth(project: Project, tasks: Task[], today: string, costs: Cost[] = []): ProjectHealth {
  const ts = tasks.filter((t) => t.projectId === project.id);
  const done = ts.filter((t) => t.status === "done").length;
  const open = ts.length - done;
  const od = ts.filter((t) => isOverdue(t, today));
  const overdueImportant = od.filter((t) => t.important).length;
  const delays = project.milestones.map((m) => ({ m, d: milestoneDelay(m, today) }));
  const delayDays = Math.max(0, ...delays.filter((x) => !x.m.actualDate || x.d > 0).map((x) => x.d));
  const nextMilestone = [...project.milestones].filter((m) => !m.actualDate).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))[0] ?? null;

  const reasons: string[] = [];
  const late = delays.filter((x) => !x.m.actualDate && x.d > 0);
  late.forEach((x) => reasons.push(`Mốc "${x.m.name}" chậm ${x.d} ngày`));
  if (od.length) reasons.push(`${od.length} việc quá hạn${overdueImportant ? `, ${overdueImportant} việc quan trọng` : ""}`);

  const sch = projectSchedule(project, ts, today);
  const spent = costs.filter((c) => c.projectId === project.id).reduce((s, c) => s + c.amount, 0);
  const budgetPct = project.budget ? Math.round((spent / project.budget) * 100) : null;
  // Ví dụ đã chi 97% ngân sách mà tiến độ mới 58% → vàng, vượt ngân sách → đỏ
  const overSpend = budgetPct !== null && budgetPct > sch.progress + 15;
  if (overSpend) reasons.push(`Đã chi ${budgetPct}% ngân sách, tiến độ mới ${sch.progress}%`);

  let health: Health = "green";
  if (project.status === "active") {
    const maxLate = Math.max(0, ...late.map((x) => x.d));
    if (maxLate > 7 || (open > 0 && od.length / open >= 0.2) || overdueImportant >= 10 || (budgetPct ?? 0) > 100) health = "red";
    else if (maxLate > 0 || od.length > 0 || overSpend) health = "yellow";
  }
  return {
    project,
    total: ts.length,
    done,
    open,
    overdue: od.length,
    overdueImportant,
    directivesOpen: ts.filter((t) => t.directive && t.status !== "done").length,
    delayDays,
    nextMilestone,
    ...sch,
    spent,
    budgetPct,
    health,
    reasons,
  };
}

/** Lọc theo dự án đang chọn ở thanh trên cùng */
export function applyProject(tasks: Task[], filter: string): Task[] {
  if (filter === "all") return tasks;
  if (filter === "office") return tasks.filter((t) => !t.projectId);
  return tasks.filter((t) => t.projectId === filter);
}

/**
 * Ai xem được dự án nào. Ví dụ: Chỉ huy trưởng Phố Nối chỉ thấy việc Phố Nối;
 * Tổng Giám đốc (Owner, Ban Tổng Giám đốc) thấy tất cả dự án.
 */
export const seesAllProjects = (u: User | null) => !!u && (u.role === "owner" || u.department === "Ban Tổng Giám đốc");
export const isProjectMember = (p: Project, u: User) => p.directorId === u.id || p.siteManagerId === u.id || !!p.memberIds?.includes(u.id);
export const visibleProjects = (projects: Project[], u: User | null) => (seesAllProjects(u) ? projects : u ? projects.filter((p) => isProjectMember(p, u)) : []);

/** Việc mình làm, theo dõi hoặc tạo thì luôn thấy; còn lại: việc dự án mình tham gia, việc văn phòng của phòng mình */
export function visibleTasks(tasks: Task[], projects: Project[], u: User | null): Task[] {
  if (!u) return [];
  if (seesAllProjects(u)) return tasks;
  const mine = new Set(visibleProjects(projects, u).map((p) => p.id));
  return tasks.filter(
    (t) => t.assigneeId === u.id || t.createdBy === u.id || t.watcherIds.includes(u.id) || (t.projectId ? mine.has(t.projectId) : t.department === u.department),
  );
}

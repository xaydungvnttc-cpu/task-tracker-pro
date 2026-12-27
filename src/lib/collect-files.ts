import type { Cost, LinkItem, Project, Task } from "./types";

export interface FileRow {
  key: string;
  link: LinkItem;
  projectId: string | null;
  from: string; // thuộc về đâu, ví dụ "Việc: Nghiệm thu sàn tầng 5"
  by: string | null;
  at: string; // YYYY-MM-DD hoặc ISO
  taskId?: string;
  kind: "project" | "cost" | "output" | "input";
  title: string; // tên việc, tên khoản chi
}

/** Gom mọi tệp, link từ việc, dự án và chứng từ chi phí về một danh sách */
export function collectFiles(tasks: Task[], projects: Project[], costs: Cost[]): FileRow[] {
  return [
    ...projects.flatMap((p) => (p.links ?? []).map((link, i) => ({ key: `${p.id}-l${i}`, link, projectId: p.id, kind: "project" as const, title: "", from: "Hồ sơ dự án", by: link.by ?? null, at: link.at ?? p.startDate ?? "" }))),
    ...costs.flatMap((c) => c.receipts.map((link, i) => ({ key: `${c.id}-r${i}`, link, projectId: c.projectId, kind: "cost" as const, title: c.title, from: `${c.flow ? "Nghiệm thu, thanh toán" : "Chi phí"}: ${c.title}`, by: link.by ?? c.createdBy, at: link.at ?? c.createdAt }))),
    ...tasks.flatMap((t) => [
      ...t.outputLinks.map((link, i) => ({ key: `${t.id}-o${i}`, link, projectId: t.projectId ?? null, kind: "output" as const, title: t.title, from: `Kết quả: ${t.title}`, by: link.by ?? t.assigneeId, at: link.at ?? t.completedAt ?? t.updatedAt, taskId: t.id })),
      ...t.inputLinks.map((link, i) => ({ key: `${t.id}-i${i}`, link, projectId: t.projectId ?? null, kind: "input" as const, title: t.title, from: `Đầu vào: ${t.title}`, by: link.by ?? t.createdBy, at: link.at ?? t.createdAt, taskId: t.id })),
    ]),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

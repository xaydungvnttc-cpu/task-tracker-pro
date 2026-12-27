"use client";

import { useState } from "react";
import { useApp } from "@/components/app-provider";
import { ProjectSelect, SearchBox } from "@/components/filters";
import { TaskCard } from "@/components/task-card";
import { Card, CardTitle, EmptyState, PageHeader, Segmented } from "@/components/ui";
import { addDays } from "@/lib/dates";
import { applyProject } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { RULES, watchList } from "@/lib/reminders";
import { isOverdue } from "@/lib/tasks";
import { plain } from "@/lib/text";
import type { Task } from "@/lib/types";

/** Chia việc theo hạn. Việc đã nộp chờ duyệt để riêng vì người làm đã xong phần mình */
function groupByDue(tasks: Task[], today: string) {
  const week = addDays(today, 7);
  const of = (t: Task) =>
    t.status === "review" ? "review" : t.status === "done" ? "done" : !t.dueDate ? "none" : isOverdue(t, today) ? "late" : t.dueDate === today ? "today" : t.dueDate <= week ? "week" : "later";
  return [
    { key: "late", title: "Quá hạn", color: "var(--chart-late)" },
    { key: "today", title: "Hôm nay", color: "var(--chart-done)" },
    { key: "week", title: "7 ngày tới", color: "var(--chart-doing)" },
    { key: "later", title: "Sau đó", color: "var(--chart-hold)" },
    { key: "none", title: "Không có hạn", color: "var(--chart-idle)" },
    { key: "review", title: "Đã nộp, chờ duyệt", color: "var(--chart-review)" },
    { key: "done", title: "Xong hôm nay", color: "var(--chart-done)" },
  ].map((g) => ({ ...g, tasks: tasks.filter((t) => of(t) === g.key) }));
}

export default function TodayPage() {
  const { scoped, tasks, me, today, projectFilter } = useApp();
  const [who, setWho] = useState<"mine" | "helping" | "team">("mine");
  const [q, setQ] = useState("");
  const base =
    who === "team" ? scoped.filter((t) => t.assigneeId !== me!.id) : applyProject(tasks, projectFilter).filter((t) => (who === "mine" ? t.assigneeId === me!.id : t.watcherIds.includes(me!.id) && t.assigneeId !== me!.id));
  const list = base
    .filter((t) => (t.status !== "done" || t.completedAt?.slice(0, 10) === today) && plain(t.title).includes(plain(q)))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || Number(b.urgent) - Number(a.urgent));
  const groups = groupByDue(list, today).filter((g) => g.tasks.length);

  return (
    <>
      <PageHeader title="Việc của tôi" desc="Việc bạn phụ trách, phối hợp và việc của cả nhóm, chia theo hạn" />
      <div className="filters mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          value={who}
          onChange={setWho}
          options={[
            { value: "mine", label: "Tôi phụ trách" },
            { value: "helping", label: "Tôi phối hợp" },
            { value: "team", label: "Cả nhóm" },
          ]}
        />
        <ProjectSelect />
        <SearchBox value={q} onChange={setQ} placeholder="Tìm công việc…" />
      </div>
      {who === "team" && can.viewReports(me!) && <WatchPanel tasks={scoped} today={today} />}
      {groups.length === 0 && <EmptyState text={who === "mine" ? "Bạn không còn việc nào. Tuyệt!" : "Không có việc nào"} />}
      <div className="space-y-4">
        {groups.map((g) => (
          <Group key={`${who}-${g.key}`} title={g.title} color={g.color} tasks={g.tasks} />
        ))}
      </div>
    </>
  );
}

function Group({ title, color, tasks }: { title: string; color: string; tasks: Task[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? tasks : tasks.slice(0, 9);
  return (
    <Card>
      <CardTitle action={<span className="num rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">{tasks.length}</span>}>
        <span className="size-2.5 rounded-full" style={{ background: color }} /> {title}
      </CardTitle>
      <div className="grid grid-cols-1 gap-2.5 p-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((t) => (
          <TaskCard key={t.id} task={t} />
        ))}
      </div>
      {tasks.length > shown.length && (
        <button className="w-full border-t border-line py-2.5 text-sm font-semibold text-brand-text hover:bg-muted" onClick={() => setAll(true)}>
          Xem thêm {tasks.length - shown.length} việc
        </button>
      )}
    </Card>
  );
}

/**
 * Việc dễ bị sót, dành cho quản lý và Ban TGĐ. Ví dụ: "Chưa có người nhận (2)" bấm mở ra danh sách để giao ngay.
 * Cùng quy tắc với bản nhắc Zalo 8:00 sáng (src/lib/reminders.ts).
 */
function WatchPanel({ tasks, today }: { tasks: Task[]; today: string }) {
  const w = watchList(tasks, today);
  const groups = [
    { title: `Trễ từ ${RULES.escalateOwner} ngày, cần Ban TGĐ chỉ đạo`, list: w.escalateOwner, tone: "text-red-600" },
    { title: `Trễ ${RULES.escalateManager}–${RULES.escalateOwner - 1} ngày, quản lý phòng đôn đốc`, list: w.escalateManager, tone: "text-amber-600" },
    { title: "Chưa có người nhận", list: w.unassigned, tone: "text-amber-600" },
    { title: `Đang làm nhưng ${RULES.staleDays} ngày chưa cập nhật`, list: w.stale, tone: "text-ink-soft" },
  ].filter((g) => g.list.length);
  if (!groups.length) return null;
  return (
    <Card className="mb-5">
      <CardTitle>Cần chú ý để không sót việc</CardTitle>
      <div className="divide-y divide-line">
        {groups.map((g) => (
          <details key={g.title} className="group px-4 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              <span className={g.tone}>{g.title}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{g.list.length}</span>
            </summary>
            <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
              {g.list.map((t) => (
                <TaskCard key={t.id} task={t} />
              ))}
            </div>
          </details>
        ))}
      </div>
    </Card>
  );
}

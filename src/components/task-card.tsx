"use client";

import clsx from "clsx";
import { CheckCircle2, Circle, Hourglass, ListChecks, MessageCircle, Paperclip, PlayCircle, Repeat } from "lucide-react";
import { useApp } from "./app-provider";
import { FileLink } from "./files";
import { Avatar, DueBadge, PriorityBadges, ProgressBar, StatusBadge } from "./ui";
import { STATUS_LABEL } from "@/lib/constants";
import { can } from "@/lib/rbac";
import { isOverdue, progressOf } from "@/lib/tasks";
import type { Task, TaskStatus } from "@/lib/types";

/** Bấm 1 chạm: Chưa làm/Tạm dừng → Đang làm → Hoàn thành */
const NEXT_STATUS: Record<TaskStatus, TaskStatus> = { todo: "in_progress", on_hold: "in_progress", in_progress: "done", review: "done", done: "todo" };

export function QuickStatusButton({ task }: { task: Task }) {
  const { me, setStatus, openReview, projectById } = useApp();
  const next = NEXT_STATUS[task.status];
  const project = projectById(task.projectId);
  const reviewing = task.status === "review";
  const allowed = !!me && (reviewing ? can.approve(me, task, project) : can.updateProgress(me, task, project));
  const Icon = task.status === "done" ? CheckCircle2 : reviewing ? Hourglass : task.status === "in_progress" ? Circle : PlayCircle;
  return (
    <button
      type="button"
      disabled={!allowed}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (reviewing) openReview([task.id]);
        else setStatus(task, next);
      }}
      title={reviewing ? (allowed ? "Bấm để duyệt hoặc trả lại" : "Đang chờ người giao duyệt") : allowed ? `Chuyển sang ${STATUS_LABEL[next]}` : "Bạn không được cập nhật việc này"}
      className={clsx(
        "shrink-0 rounded-full p-0.5 transition disabled:opacity-40",
        task.status === "done" ? "text-chart-done" : reviewing ? "text-chart-review" : task.status === "in_progress" ? "text-blue-500 hover:text-emerald-500" : "text-ink-soft hover:text-blue-500",
      )}
    >
      <Icon size={22} />
    </button>
  );
}

/**
 * Việc đã xong: hiện link kết quả để nhìn là biết hoàn thành thế nào.
 * Ví dụ: "📎 Biên bản nghiệm thu có chữ ký TVGS · Ảnh hiện trường". Xong mà không có link thì báo đỏ.
 */
export function ResultLinks({ task }: { task: Task }) {
  if (task.status !== "done" && task.status !== "review") return null;
  if (!task.outputLinks.length) return <div className="mt-1.5 text-[11px] font-medium text-red-600">Thiếu link kết quả</div>;
  return (
    <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
      <Paperclip size={12} className="shrink-0 text-emerald-600" />
      {task.outputLinks.slice(0, 2).map((l, i) => (
        <FileLink key={i} link={l} className="max-w-[16rem] truncate text-brand-text hover:underline" />
      ))}
      {task.outputLinks.length > 2 && <span className="text-ink-soft">+{task.outputLinks.length - 2}</span>}
    </div>
  );
}

/** Thẻ task dùng chung cho Hôm nay, Kanban, Eisenhower, Danh sách */
export function TaskCard({ task, compact, showStatus = true }: { task: Task; compact?: boolean; showStatus?: boolean }) {
  const { openTask, userById, projectById, projectFilter, today } = useApp();
  const project = projectFilter === "all" ? projectById(task.projectId) : undefined;
  const pct = progressOf(task);
  const overdue = isOverdue(task, today);
  const talk = task.comments.filter((c) => !c.kind).length;
  const files = task.inputLinks.length + task.outputLinks.length;
  return (
    <div
      onClick={() => openTask(task.id)}
      className={clsx(
        "group cursor-pointer rounded-xl border bg-surface p-3 shadow-sm transition hover:-translate-y-px hover:shadow-card",
        overdue ? "border-red-300 border-l-4 border-l-red-500 dark:border-red-900" : "border-line",
        task.status === "done" && "opacity-70",
      )}
    >
      <div className="flex items-start gap-2">
        <QuickStatusButton task={task} />
        <div className="min-w-0 flex-1">
          <div className={clsx("text-sm font-medium leading-snug text-ink", task.status === "done" && "line-through")}>{task.title}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {project && (
              <span className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: project.color }} title={project.name}>
                {project.code}
              </span>
            )}
            {task.directive && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-300">Chỉ đạo</span>}
            <PriorityBadges task={task} />
            {showStatus && <StatusBadge status={task.status} />}
            {task.recurrence && <Repeat size={12} className="text-ink-soft" aria-label="Việc định kỳ" />}
          </div>
          <ResultLinks task={task} />
        </div>
        <Avatar user={userById(task.assigneeId)} size={26} />
      </div>
      {!compact && task.checklist.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2">
          <ListChecks size={13} className="text-ink-soft" />
          <ProgressBar value={pct} tone={overdue ? "red" : pct === 100 ? "green" : "brand"} />
          <span className="text-[11px] text-ink-soft">{pct}%</span>
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-soft">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{task.department}</span>
          {talk > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5">
              <MessageCircle size={12} /> {talk}
            </span>
          )}
          {files > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5">
              <Paperclip size={12} /> {files}
            </span>
          )}
        </span>
        <DueBadge task={task} today={today} />
      </div>
    </div>
  );
}

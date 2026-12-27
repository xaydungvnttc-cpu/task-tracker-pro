"use client";

import { useApp } from "./app-provider";
import { DragBoard } from "./drag-board";
import { STATUS_DOT, STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { can } from "@/lib/rbac";
import type { Task, TaskStatus } from "@/lib/types";

/** Bảng 5 cột trạng thái, dùng chung cho Bảng tiến độ và từng dự án */
export function StatusBoard({ tasks }: { tasks: Task[] }) {
  const { me, setStatus, reviewQueue, openReview, projectById } = useApp();
  const mine = tasks.filter((t) => reviewQueue.includes(t));
  // Cột Hoàn thành chỉ hiện việc xong trong 30 ngày gần nhất để bảng gọn
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const columns = STATUS_ORDER.map((s) => {
    const list = tasks
      .filter((t) => t.status === s && (s !== "done" || (t.completedAt ?? "") >= since))
      .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
    return {
      id: s,
      className: "border-line bg-muted/60",
      tasks: list,
      footer:
        s === "review" && mine.length > 0 ? (
          <div className="m-2 mt-0 rounded-xl bg-amber-100 p-3 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            <b>{mine.length} việc đang chờ bạn duyệt</b>
            <div className="mt-0.5">Duyệt để hoàn thành, hoặc trả lại kèm góp ý.</div>
            <button className="mt-2 w-full rounded-lg bg-amber-800 py-2 font-semibold text-white hover:bg-amber-900" onClick={() => openReview(mine.map((t) => t.id))}>
              Duyệt lần lượt
            </button>
          </div>
        ) : undefined,
      header: (
        <div className="flex items-center gap-2 px-3 pt-3 pb-1 text-sm font-semibold">
          <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[s]}`} /> {STATUS_LABEL[s]}
          <span className="ml-auto rounded-full bg-surface px-2 text-xs text-ink-soft">{list.length}</span>
        </div>
      ),
    };
  });

  return (
    <DragBoard
      showStatus={false}
      columns={columns}
      canDrag={(t) => !!me && (can.updateProgress(me, t, projectById(t.projectId)) || (t.status === "review" && can.approve(me, t, projectById(t.projectId))))}
      onMove={(t, col) => setStatus(t, col as TaskStatus)}
      layoutClass="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 thin-scroll sm:mx-0 sm:px-0 xl:grid xl:grid-cols-5 xl:overflow-visible [&>*]:w-[82vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-72 xl:[&>*]:w-auto"
      bodyClass="max-h-[calc(100dvh-13rem)]"
    />
  );
}

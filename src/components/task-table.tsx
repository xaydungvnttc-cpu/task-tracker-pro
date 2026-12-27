"use client";

import { Repeat } from "lucide-react";
import { useState } from "react";
import { useApp } from "./app-provider";
import { DataTable, type Col } from "./data-table";
import { QuickStatusButton } from "./task-card";
import { Avatar, Button, DueBadge, PriorityBadges, ProgressBar, Select, StatusBadge } from "./ui";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { can } from "@/lib/rbac";
import { hoursOf, isOverdue, progressOf } from "@/lib/tasks";
import { formatHours } from "@/lib/money";
import type { Task } from "@/lib/types";

/** Cột của bảng việc, dùng cho cả màn hình và file Excel */
export function useTaskCols(phaseOf?: (t: Task) => string): Col<Task>[] {
  const { userById, today } = useApp();
  return [
    {
      key: "title",
      label: "Công việc",
      width: 46,
      get: (t) => t.title,
      render: (t) => (
        <div className="flex sm:min-w-60 items-center gap-2">
          <QuickStatusButton task={t} />
          <div className="min-w-0">
            <div className={t.status === "done" ? "text-ink-soft line-through" : "font-medium"}>
              {t.title} {t.recurrence && <Repeat size={12} className="inline text-ink-soft" aria-label="Việc định kỳ" />}
            </div>
            <PriorityBadges task={t} />
          </div>
        </div>
      ),
    },
    ...(phaseOf ? [{ key: "phase", label: "Giai đoạn", get: phaseOf, width: 24 }] : []),
    {
      key: "who",
      label: "Phụ trách",
      width: 22,
      get: (t) => userById(t.assigneeId)?.name ?? "Chưa giao",
      render: (t) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <Avatar user={userById(t.assigneeId)} size={24} /> {userById(t.assigneeId)?.name ?? "Chưa giao"}
        </span>
      ),
    },
    { key: "status", label: "Trạng thái", width: 14, get: (t) => STATUS_LABEL[t.status], render: (t) => <span className="whitespace-nowrap"><StatusBadge status={t.status} /></span> },
    { key: "due", label: "Hạn", type: "date", get: (t) => t.dueDate, render: (t) => <DueBadge task={t} today={today} /> },
    {
      key: "pct",
      label: "Tiến độ",
      type: "pct",
      get: progressOf,
      render: (t) => {
        const p = progressOf(t);
        return (
          <span className="flex w-28 items-center gap-2">
            <ProgressBar value={p} tone={isOverdue(t, today) ? "red" : p === 100 ? "green" : "blue"} /> <span className="w-9 text-xs">{p}%</span>
          </span>
        );
      },
    },
    { key: "hours", label: "Giờ đã làm", type: "dec", get: hoursOf, render: (t) => <span className="whitespace-nowrap">{formatHours(hoursOf(t))}{t.estimateHours ? <span className="text-ink-soft"> / {formatHours(t.estimateHours)}</span> : null}</span> },
  ];
}

/** Bảng việc có chọn nhiều dòng để đổi trạng thái, giao người, dời hạn một lượt */
export function TaskTable({ tasks, phaseOf, empty = "Không có việc phù hợp bộ lọc" }: { tasks: Task[]; phaseOf?: (t: Task) => string; empty?: string }) {
  const { openTask, saveTask, users, me, projectById, toast } = useApp();
  const cols = useTaskCols(phaseOf);
  const [picked, setPicked] = useState(new Set<string>());
  const [busy, setBusy] = useState(false);
  const chosen = tasks.filter((t) => picked.has(t.id));

  const bulk = async (change: (t: Task) => Partial<Task>, needEdit: boolean) => {
    setBusy(true);
    let ok = 0;
    let skipped = 0;
    for (const t of chosen) {
      if (needEdit && !can.editTask(me!, t, projectById(t.projectId))) {
        skipped++;
        continue;
      }
      if (await saveTask({ ...t, ...change(t) })) ok++;
      else skipped++;
    }
    setBusy(false);
    setPicked(new Set());
    toast(`Đã cập nhật ${ok} việc${skipped ? `, ${skipped} việc không đủ điều kiện hoặc không có quyền` : ""}`, skipped ? "info" : "success");
  };

  return (
    <div className="space-y-2">
      {chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-steel-900 px-4 py-2.5 text-sm text-white">
          <b>Đã chọn {chosen.length} việc</b>
          <div className="flex-1" />
          <Select className="h-9 w-auto py-0 text-xs" disabled={busy} value="" onChange={(e) => bulk(() => ({ status: e.target.value as Task["status"] }), false)} aria-label="Đổi trạng thái">
            <option value="">Đổi trạng thái…</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
          {can.assignOthers(me!) && (
            <Select
              className="h-9 w-auto max-w-44 py-0 text-xs"
              disabled={busy}
              value=""
              onChange={(e) => {
                const u = users.find((x) => x.id === e.target.value);
                if (u) void bulk(() => ({ assigneeId: u.id, department: u.department }), true);
              }}
              aria-label="Giao cho"
            >
              <option value="">Giao cho…</option>
              {users.filter((u) => !u.pending).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          )}
          <Select className="h-9 w-auto py-0 text-xs" disabled={busy} value="" onChange={(e) => bulk((t) => (t.dueDate ? { dueDate: addDays(t.dueDate, Number(e.target.value)) } : {}), true)} aria-label="Dời hạn">
            <option value="">Dời hạn…</option>
            {[1, 3, 7, 14].map((n) => (
              <option key={n} value={n}>
                Thêm {n} ngày
              </option>
            ))}
          </Select>
          <Button size="sm" className="h-9" disabled={busy} onClick={() => setPicked(new Set())}>
            Bỏ chọn
          </Button>
        </div>
      )}
      <DataTable cols={cols} rows={tasks} rowKey={(t) => t.id} onRow={(t) => openTask(t.id)} empty={empty} minWidth={980} selected={picked} onSelect={setPicked} />
    </div>
  );
}

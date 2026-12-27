"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { useApp } from "./app-provider";
import { Avatar, EmptyState, Segmented } from "./ui";
import { addDays, diffDays, formatDate, monthLabel, startOfMonth, startOfWeek } from "@/lib/dates";
import { milestoneDelay } from "@/lib/projects";
import { isOverdue, progressOf } from "@/lib/tasks";
import type { Project, Task } from "@/lib/types";

type Zoom = "day" | "week" | "month";
const PX: Record<Zoom, number> = { day: 34, week: 14, month: 5 };
const ROW = 40;
const LABEL = "w-40 sm:w-72";

/**
 * Dòng thời gian: thanh tô theo % hoàn thành, viền đỏ = đang trễ, vạch đỏ = hôm nay, hình thoi = mốc hợp đồng.
 * Ví dụ mốc "Cất nóc" kế hoạch 15/12 chưa xong thì hình thoi đỏ kèm số ngày chậm.
 */
export function Gantt({ tasks, project }: { tasks: Task[]; project?: Project }) {
  const { today, userById, openTask } = useApp();
  const [zoom, setZoom] = useState<Zoom>("week");
  const [withDone, setWithDone] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const rows = tasks
    .filter((t) => t.dueDate && (withDone || t.status !== "done"))
    .map((t) => ({ t, s: t.startDate && t.startDate <= t.dueDate! ? t.startDate : t.dueDate!, e: t.dueDate! }))
    .sort((a, b) => a.s.localeCompare(b.s) || a.e.localeCompare(b.e));
  const ms = [...(project?.milestones ?? [])].sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));

  const px = PX[zoom];
  // Khung nhìn: đủ các việc đang hiện, tối thiểu 2 tuần trước tới 6 tuần sau hôm nay
  const from = startOfWeek([addDays(today, -14), ...rows.map((r) => r.s)].sort()[0]);
  const to = [addDays(today, 42), ...rows.map((r) => addDays(r.e, 7)), ...ms.map((m) => addDays(m.plannedDate, 14))].sort().at(-1)!;
  const days = diffDays(to, from) + 1;
  const x = (d: string) => diffDays(d, from) * px;

  useEffect(() => {
    // Mở ra là thấy ngay vạch hôm nay
    box.current?.scrollTo({ left: Math.max(0, x(today) - 160) });
  }, [zoom, from, withDone]); // eslint-disable-line react-hooks/exhaustive-deps

  const months: string[] = [];
  for (let m = startOfMonth(from); m <= to; m = startOfMonth(addDays(m, 32))) months.push(m);
  const ticks: string[] = [];
  if (zoom === "day") for (let i = 0; i < days; i++) ticks.push(addDays(from, i));
  else if (zoom === "week") for (let i = 0; i < days; i += 7) ticks.push(addDays(from, i));

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <span className="text-sm font-semibold">Dòng thời gian</span>
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          <input type="checkbox" className="size-4 accent-brand-600" checked={withDone} onChange={(e) => setWithDone(e.target.checked)} /> Hiện cả việc đã xong
        </label>
        <div className="flex-1" />
        <Segmented value={zoom} onChange={setZoom} options={[{ value: "day", label: "Ngày" }, { value: "week", label: "Tuần" }, { value: "month", label: "Tháng" }]} />
      </div>
      {rows.length === 0 && ms.length === 0 ? (
        <div className="p-4">
          <EmptyState text="Chưa có việc nào có ngày để vẽ" />
        </div>
      ) : (
        <div ref={box} className="max-h-[70vh] overflow-auto thin-scroll">
          <div className="relative flex w-max min-w-full">
            {/* Cột tên dính bên trái */}
            <div className={clsx("sticky left-0 z-20 shrink-0 border-r border-line bg-surface", LABEL)}>
              <div className="sticky top-0 z-10 flex h-12 items-end border-b border-line bg-muted px-3 pb-1.5 text-xs font-semibold text-ink-soft">Công việc ({rows.length})</div>
              {ms.length > 0 && (
                <div className="flex items-center border-b border-line px-3 text-sm font-semibold" style={{ height: ROW + 14 }}>
                  Mốc hợp đồng
                </div>
              )}
              {rows.map(({ t }) => (
                <button key={t.id} onClick={() => openTask(t.id)} className="flex w-full items-center gap-2 border-b border-line px-3 text-left hover:bg-muted" style={{ height: ROW }} title={t.title}>
                  <Avatar user={userById(t.assigneeId)} size={24} />
                  <span className="truncate text-[13px] font-medium">{t.title}</span>
                </button>
              ))}
            </div>
            <div className="relative" style={{ width: days * px }}>
              <div className="sticky top-0 z-10 h-12 border-b border-line bg-muted">
                {months.map((m) => (
                  <span key={m} className="absolute top-1 whitespace-nowrap border-l border-line pl-1.5 text-xs font-semibold" style={{ left: Math.max(0, x(m)) }}>
                    {m >= from || x(startOfMonth(addDays(m, 32))) > 110 ? monthLabel(m) : ""}
                  </span>
                ))}
                {ticks.map((d) => (
                  <span key={d} className={clsx("num absolute bottom-1 text-center text-[11px]", d === today ? "font-bold text-chart-late" : "text-ink-soft")} style={{ left: x(d), width: zoom === "day" ? px : undefined }}>
                    {Number(d.slice(8))}
                  </span>
                ))}
              </div>
              {ms.length > 0 && (
                <div className="relative border-b border-line bg-muted/40" style={{ height: ROW + 14 }}>
                  {ms.map((m, i) => {
                    const late = milestoneDelay(m, today);
                    const show = m.plannedDate >= from;
                    return show ? (
                      <span key={m.id} className={clsx("absolute flex items-center gap-1 whitespace-nowrap text-[11px] font-medium", i % 2 ? "top-7" : "top-1.5")} style={{ left: x(m.plannedDate) + px / 2 - 6 }} title={`${m.name}: kế hoạch ${formatDate(m.plannedDate, true)}`}>
                        <span className={clsx("size-3 rotate-45 rounded-[2px]", m.actualDate ? "bg-chart-done" : late ? "bg-chart-late" : "bg-chart-review")} />
                        {m.name} {late > 0 && <b className="text-chart-late">chậm {late} ngày</b>}
                      </span>
                    ) : null;
                  })}
                </div>
              )}
              {rows.map(({ t, s, e }) => {
                const pct = progressOf(t);
                const late = isOverdue(t, today);
                const w = Math.max(px, (diffDays(e, s) + 1) * px);
                return (
                  <div key={t.id} className="relative border-b border-line" style={{ height: ROW }}>
                    <button
                      onClick={() => openTask(t.id)}
                      title={`${t.title}: ${formatDate(s)} đến ${formatDate(e)}, xong ${pct}%`}
                      className={clsx("absolute top-2 flex h-6 items-center overflow-hidden rounded-lg bg-chart-doing/25 hover:brightness-95", late && "outline-2 outline-chart-late")}
                      style={{ left: x(s), width: w }}
                    >
                      <span className={clsx("absolute inset-y-0 left-0", t.status === "review" ? "bg-chart-review" : pct === 100 ? "bg-chart-done" : "bg-chart-doing")} style={{ width: `${pct}%` }} />
                    </button>
                    <span className="num absolute top-3 text-[11px] font-semibold text-ink-soft" style={{ left: x(s) + w + 6 }}>
                      {pct}%
                    </span>
                  </div>
                );
              })}
              <div className="pointer-events-none absolute bottom-0 top-8 z-[5] w-0.5 bg-chart-late" style={{ left: x(today) + px / 2 }} aria-hidden />
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-xs text-ink-soft">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded bg-chart-doing" /> Phần đã làm</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded bg-chart-doing/25 outline-2 outline-chart-late" /> Viền đỏ: đang trễ</span>
        <span className="flex items-center gap-1.5"><i className="h-3.5 w-0.5 bg-chart-late" /> Hôm nay</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rotate-45 bg-chart-review" /> Mốc hợp đồng</span>
      </div>
    </div>
  );
}

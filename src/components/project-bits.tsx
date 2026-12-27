"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { useMemo } from "react";
import { useApp } from "./app-provider";
import { SAMPLE_PREFIX } from "@/lib/constants";
import { diffDays, formatDate } from "@/lib/dates";
import { projectHealth, SCHEDULE_LABEL, type Phase, type ProjectHealth, type Schedule } from "@/lib/projects";
import type { Project } from "@/lib/types";

const SCHEDULE_STYLE: Record<Schedule, string> = {
  late: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  ontime: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  early: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  prepare: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  done: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};
export const scheduleTone = (s: Schedule) => (s === "late" ? "red" : s === "early" || s === "ontime" || s === "done" ? "green" : "blue") as "red" | "green" | "blue";

export function ScheduleBadge({ value, className }: { value: Schedule; className?: string }) {
  return <span className={clsx("whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", SCHEDULE_STYLE[value], className)}>{SCHEDULE_LABEL[value]}</span>;
}

/** Câu báo số minh họa cho mọi nơi có số tiền, chỉ số của dự án mẫu, kể cả tệp Excel; "" nếu không có dự án mẫu */
export function useSampleText(projects: Project[]): string {
  const { mode } = useApp();
  const n = mode === "demo" ? projects.length : projects.filter((p) => p.id.startsWith(SAMPLE_PREFIX)).length;
  return !n ? "" : n === projects.length ? "Dự án mẫu, mọi số liệu là số minh họa" : `Đang cộng cả ${n} dự án mẫu, số của các dự án đó là số minh họa`;
}

export function SampleNote({ projects, className }: { projects: Project[]; className?: string }) {
  const text = useSampleText(projects);
  return text ? <p className={clsx("inline-block rounded-full bg-amber-300 px-3 py-1 text-xs font-semibold text-amber-950", className)}>{text}</p> : null;
}

/** Tình trạng mọi dự án mình được xem, dự án nguy cấp lên đầu */
export function useProjectHealth(filter: (p: Project) => boolean = () => true): ProjectHealth[] {
  const { projects, tasks, today, costs } = useApp();
  const list = useMemo(() => projects.map((p) => projectHealth(p, tasks, today, costs)), [projects, tasks, today, costs]);
  const rank = { red: 0, yellow: 1, green: 2 };
  return list.filter((h) => filter(h.project)).sort((a, b) => Number(a.project.status === "done") - Number(b.project.status === "done") || rank[a.health] - rank[b.health] || b.delayDays - a.delayDays);
}

/** "còn 23 ngày" hoặc "quá 5 ngày" so với ngày bàn giao hợp đồng */
export function endNote(p: Project, today: string): string {
  if (p.status === "done") return "đã bàn giao";
  if (p.startDate && p.startDate > today) return `bắt đầu ${formatDate(p.startDate)}`;
  if (!p.endDate) return "";
  const d = diffDays(p.endDate, today);
  return d < 0 ? `quá ${-d} ngày` : `còn ${d} ngày`;
}

export const peopleOf = (p: Project) => Array.from(new Set([p.directorId, p.siteManagerId, ...(p.memberIds ?? [])].filter((x): x is string => !!x)));

/** Dải giai đoạn theo mốc hợp đồng; bấm để lọc việc của giai đoạn đó */
export function PhaseStrip({ phases, value, onChange }: { phases: Phase[]; value: string | null; onChange: (id: string | null) => void }) {
  if (!phases.length) return null;
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 thin-scroll">
      {phases.map((f) => {
        const on = value === f.milestone.id;
        const cur = f.state === "current";
        return (
          <button
            key={f.milestone.id}
            onClick={() => onChange(on ? null : f.milestone.id)}
            title={f.milestone.name}
            aria-pressed={on}
            className={clsx(
              "min-w-40 flex-1 rounded-2xl border px-3.5 py-2.5 text-left transition",
              cur ? "border-transparent bg-linear-to-b from-brand-500 to-brand-700 text-white shadow-md shadow-brand-700/20" : f.state === "done" ? "border-transparent bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "border-line bg-surface",
              on && "outline-2 outline-offset-2 outline-brand-500",
            )}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              {f.state === "done" && <Check size={14} className="shrink-0" />} <span className="flex-1 truncate">{f.milestone.name}</span>
            </span>
            <span className={clsx("num mt-0.5 block whitespace-nowrap text-xs", cur ? "text-white/85" : f.state === "next" ? "text-ink-soft" : "")}>
              {f.state === "done" ? `Xong ${formatDate(f.milestone.actualDate)}` : `Hạn ${formatDate(f.to)}`} · {f.done}/{f.tasks.length}
              {f.overdue > 0 && ` · ${f.overdue} trễ`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

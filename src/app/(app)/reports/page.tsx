"use client";

import clsx from "clsx";
import { Building2, CalendarClock, ChevronRight, FileSpreadsheet, Layers, Printer, Timer, Users, Wallet, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useApp } from "@/components/app-provider";
import { Rows, type Series } from "@/components/charts";
import { DataTable, exportTable, type Col } from "@/components/data-table";
import { ProjectSelect, useRange } from "@/components/filters";
import { ScheduleBadge, useProjectHealth } from "@/components/project-bits";
import { Button, Card, CardTitle, PageHeader } from "@/components/ui";
import { APP_NAME, STATUS_COLOR, STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { diffDays, formatDate } from "@/lib/dates";
import { formatHours, formatMoney, shortMoney } from "@/lib/money";
import { SCHEDULE_LABEL, type ProjectHealth } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { finishedAt, hoursOf, inPeriod, isDueWithin, isOpen, isOverdue, onTime, progressOf, timeEntries } from "@/lib/tasks";
import type { Task, User } from "@/lib/types";

type Key = "progress" | "people" | "ontime" | "load" | "hours" | "budget";
const REPORTS: { key: Key; label: string; desc: string; icon: LucideIcon }[] = [
  { key: "progress", label: "Tiến độ dự án", desc: "Làm được bao nhiêu so với mức cần đạt hôm nay", icon: Building2 },
  { key: "people", label: "Hiệu suất nhân viên", desc: "Ai xong bao nhiêu việc, đúng hạn mấy phần trăm", icon: Users },
  { key: "ontime", label: "Đúng hạn & trễ hạn", desc: "Việc trễ nằm ở đâu, trễ bao lâu", icon: CalendarClock },
  { key: "load", label: "Khối lượng việc đang mở", desc: "Ai đang ôm nhiều việc, ai còn trống", icon: Layers },
  { key: "hours", label: "Giờ làm", desc: "Giờ đã ghi so với giờ dự kiến của từng dự án", icon: Timer },
  { key: "budget", label: "Ngân sách & chi phí", desc: "Đã chi bao nhiêu so với ngân sách và tiến độ", icon: Wallet },
];

interface Report {
  tiles: [string, string | number, boolean?][];
  chart?: { title: string; node: ReactNode };
  // Bảng: các hàm bên dưới gói sẵn kiểu dữ liệu từng báo cáo
  table: ReactNode;
  exportXlsx: () => void;
}

const DONE: Series = { name: "Hoàn thành", color: "var(--chart-done)" };
const LATE: Series = { name: "Quá hạn", color: "var(--chart-late)" };

export default function ReportsPage() {
  const app = useApp();
  const { scoped, users, today, me, projects, projectById, userById, projectFilter, costs } = app;
  const range = useRange("year");
  const showBudget = projects.some((p) => can.costs(me!, p)) || can.costs(me!);
  const menu = REPORTS.filter((r) => (r.key === "people" || r.key === "load" ? can.viewReports(me!) || projects.some((p) => can.assignOthers(me!, p)) : r.key === "budget" ? showBudget : true));
  const [key, setKey] = useState<Key>("progress");
  const cur = REPORTS.find((r) => r.key === key)!;
  const health = useProjectHealth((p) => projectFilter === "all" || p.id === projectFilter);

  const tasks = scoped.filter((t) => inPeriod(t, range.from, range.to));
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
  const projectName = (t: Task) => projectById(t.projectId)?.name ?? "Khối văn phòng";

  function make<T>(cols: Col<T>[], rows: T[], rowKey: (r: T) => string, tiles: Report["tiles"], chart?: Report["chart"], onRow?: (r: T) => void): Report {
    return {
      tiles,
      chart,
      table: <DataTable cols={cols} rows={rows} rowKey={rowKey} onRow={onRow} pageSize={500} empty="Chưa có dữ liệu trong khoảng này" minWidth={700} />,
      exportXlsx: () => exportTable(`bao-cao-${key}`, cur.label, `${key === "progress" || key === "load" ? `Tính tới ${formatDate(today, true)}` : range.label}`, cols, rows),
    };
  }

  const build: Record<Key, () => Report> = {
    progress: () => {
      const running = health.filter((h) => h.project.status !== "done");
      const cols: Col<ProjectHealth>[] = [
        { key: "p", label: "Dự án", width: 34, get: (h) => h.project.name },
        { key: "s", label: "So với lịch", width: 14, get: (h) => SCHEDULE_LABEL[h.schedule], render: (h) => <ScheduleBadge value={h.schedule} /> },
        { key: "a", label: "Tiến độ", type: "pct", get: (h) => h.progress },
        { key: "e", label: "Cần đạt", type: "pct", get: (h) => h.expected },
        { key: "t", label: "Tổng việc", type: "int", get: (h) => h.total, total: String },
        { key: "d", label: "Xong", type: "int", get: (h) => h.done, total: String },
        { key: "o", label: "Quá hạn", type: "int", get: (h) => h.overdue, total: String },
        { key: "m", label: "Mốc kế tiếp", width: 34, get: (h) => (h.nextMilestone ? `${h.nextMilestone.name} (${formatDate(h.nextMilestone.plannedDate)})` : "") },
        { key: "b", label: "Bàn giao", type: "date", get: (h) => h.project.endDate },
      ];
      const sum = (f: (h: ProjectHealth) => number) => health.reduce((s, h) => s + f(h), 0);
      return make(cols, health, (h) => h.project.id, [
        ["Dự án", health.length],
        ["Tiến độ trung bình", `${running.length ? Math.round(running.reduce((s, h) => s + h.progress, 0) / running.length) : 0}%`],
        ["Việc hoàn thành", `${sum((h) => h.done)} / ${sum((h) => h.total)}`],
        ["Việc quá hạn", sum((h) => h.overdue), sum((h) => h.overdue) > 0],
      ], {
        title: "Tiến độ thực tế và mức cần đạt",
        node: <Rows max={100} data={health.map((h) => ({ key: h.project.id, label: h.project.name, values: [h.progress, h.expected] }))} series={[{ name: "Tiến độ thực tế", color: "var(--chart-done)" }, { name: "Cần đạt hôm nay", color: "var(--chart-idle)" }]} format={(n) => `${n}%`} />,
      });
    },
    people: () => {
      const rows = users
        .map((u) => {
          const mine = tasks.filter((t) => t.assigneeId === u.id);
          const done = mine.filter((t) => t.status === "done");
          const due = done.filter((t) => t.dueDate);
          return { u, total: mine.length, done: done.length, doing: mine.filter((t) => t.status !== "done" && !isOverdue(t, today)).length, late: mine.filter((t) => isOverdue(t, today)).length, rate: pct(due.filter(onTime).length, due.length), hours: timeEntries(scoped).filter((e) => e.userId === u.id && e.date >= range.from && e.date <= range.to).reduce((s, e) => s + e.hours, 0) };
        })
        .filter((r) => r.total)
        .sort((a, b) => b.done - a.done);
      type R = (typeof rows)[number];
      const cols: Col<R>[] = [
        { key: "u", label: "Nhân viên", width: 26, get: (r) => r.u.name },
        { key: "d", label: "Phòng ban", width: 30, get: (r) => r.u.department },
        { key: "t", label: "Tổng việc", type: "int", get: (r) => r.total, total: String },
        { key: "x", label: "Hoàn thành", type: "int", get: (r) => r.done, total: String },
        { key: "o", label: "Đang làm", type: "int", get: (r) => r.doing, total: String },
        { key: "l", label: "Quá hạn", type: "int", get: (r) => r.late, total: String },
        { key: "r", label: "Đúng hạn", type: "pct", get: (r) => r.rate },
        { key: "h", label: "Giờ làm", type: "dec", get: (r) => r.hours, total: formatHours },
      ];
      const dueAll = tasks.filter((t) => t.status === "done" && t.dueDate);
      return make(cols, rows, (r) => r.u.id, [
        ["Nhân viên có việc", rows.length],
        ["Việc hoàn thành", rows.reduce((s, r) => s + r.done, 0)],
        ["Đúng hạn", `${pct(dueAll.filter(onTime).length, dueAll.length) ?? 0}%`],
        ["Việc quá hạn", rows.reduce((s, r) => s + r.late, 0), rows.some((r) => r.late)],
      ], {
        title: "Việc theo từng người",
        node: <Rows stacked data={rows.slice(0, 15).map((r) => ({ key: r.u.id, label: r.u.name, values: [r.done, r.doing, r.late] }))} series={[DONE, { name: "Đang làm", color: "var(--chart-doing)" }, LATE]} />,
      });
    },
    ontime: () => {
      const due = tasks.filter((t) => t.dueDate);
      const done = due.filter((t) => t.status === "done");
      const good = done.filter(onTime);
      const lateList = due.filter((t) => (t.status === "done" ? !onTime(t) : isOverdue(t, today)));
      const days = (t: Task) => diffDays(finishedAt(t)?.slice(0, 10) ?? today, t.dueDate!);
      const groups = Array.from(new Set(due.map(projectName)));
      const cols: Col<Task>[] = [
        { key: "t", label: "Công việc", width: 44, get: (t) => t.title },
        { key: "p", label: "Dự án", width: 30, get: projectName },
        { key: "u", label: "Phụ trách", width: 22, get: (t) => userById(t.assigneeId)?.name ?? "Chưa giao" },
        { key: "d", label: "Hạn", type: "date", get: (t) => t.dueDate },
        { key: "f", label: "Ngày xong", type: "date", get: (t) => finishedAt(t)?.slice(0, 10) ?? null },
        { key: "n", label: "Trễ (ngày)", type: "int", get: days },
        { key: "s", label: "Trạng thái", width: 14, get: (t) => STATUS_LABEL[t.status] },
      ];
      const late = lateList.sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || days(b) - days(a));
      return make(cols, late, (t) => t.id, [
        ["Việc xong đúng hạn", good.length],
        ["Tỷ lệ đúng hạn", `${pct(good.length, done.length) ?? 0}%`],
        ["Xong nhưng trễ", done.length - good.length],
        ["Đang quá hạn", lateList.filter((t) => t.status !== "done").length, lateList.some((t) => t.status !== "done")],
      ], {
        title: "Đúng hạn và trễ hạn theo dự án",
        node: (
          <Rows
            stacked
            data={groups.map((g) => {
              const ts = due.filter((t) => projectName(t) === g);
              return { key: g, label: g, values: [ts.filter((t) => t.status === "done" && onTime(t)).length, ts.filter((t) => t.status === "done" && !onTime(t)).length, ts.filter((t) => isOverdue(t, today) && t.status !== "done").length] };
            })}
            series={[{ name: "Xong đúng hạn", color: "var(--chart-done)" }, { name: "Xong trễ", color: "var(--chart-review)" }, { name: "Đang quá hạn", color: "var(--chart-late)" }]}
          />
        ),
      }, (t) => app.openTask(t.id));
    },
    load: () => {
      const open = scoped.filter((t) => t.status !== "done");
      const rows = [...users.map((u) => ({ u: u as User | null, ts: open.filter((t) => t.assigneeId === u.id) })), { u: null, ts: open.filter((t) => !t.assigneeId) }].filter((r) => r.ts.length).sort((a, b) => b.ts.length - a.ts.length);
      type R = (typeof rows)[number];
      const left = (ts: Task[]) => ts.filter(isOpen).reduce((s, t) => s + Math.max(0, (t.estimateHours ?? 0) * (1 - progressOf(t) / 100)), 0);
      const sts = STATUS_ORDER.filter((s) => s !== "done");
      const cols: Col<R>[] = [
        { key: "u", label: "Nhân viên", width: 26, get: (r) => r.u?.name ?? "Chưa giao ai" },
        { key: "n", label: "Đang mở", type: "int", get: (r) => r.ts.length, total: String },
        ...sts.map((s): Col<R> => ({ key: s, label: STATUS_LABEL[s], type: "int", get: (r) => r.ts.filter((t) => t.status === s).length, total: String })),
        { key: "o", label: "Quá hạn", type: "int", get: (r) => r.ts.filter((t) => isOverdue(t, today)).length, total: String },
        { key: "7", label: "Hạn 7 ngày tới", type: "int", get: (r) => r.ts.filter((t) => isDueWithin(t, today, 7)).length, total: String },
        { key: "h", label: "Giờ dự kiến còn lại", type: "dec", get: (r) => Math.round(left(r.ts) * 10) / 10, total: formatHours },
      ];
      return make(cols, rows, (r) => r.u?.id ?? "none", [
        ["Việc đang mở", open.length],
        ["Trung bình mỗi người", rows.filter((r) => r.u).length ? formatHours(open.filter((t) => t.assigneeId).length / rows.filter((r) => r.u).length) : 0],
        ["Tới hạn 7 ngày", open.filter((t) => isDueWithin(t, today, 7)).length],
        ["Chưa giao ai", open.filter((t) => !t.assigneeId).length, open.some((t) => !t.assigneeId)],
      ], {
        title: "Việc đang mở theo từng người",
        node: <Rows stacked data={rows.slice(0, 15).map((r) => ({ key: r.u?.id ?? "none", label: r.u?.name ?? "Chưa giao ai", values: sts.map((s) => r.ts.filter((t) => t.status === s).length) }))} series={sts.map((s) => ({ name: STATUS_LABEL[s], color: STATUS_COLOR[s] }))} />,
      });
    },
    hours: () => {
      const es = timeEntries(scoped).filter((e) => e.date >= range.from && e.date <= range.to);
      const names = Array.from(new Set(es.map((e) => projectName(e.task))));
      const rows = names
        .map((name) => {
          const mine = es.filter((e) => projectName(e.task) === name);
          const ts = Array.from(new Set(mine.map((e) => e.task)));
          return { name, hours: mine.reduce((s, e) => s + e.hours, 0), people: new Set(mine.map((e) => e.userId)).size, tasks: ts.length, est: ts.reduce((s, t) => s + (t.estimateHours ?? 0), 0), all: ts.reduce((s, t) => s + (t.estimateHours ? hoursOf(t) : 0), 0) };
        })
        .sort((a, b) => b.hours - a.hours);
      type R = (typeof rows)[number];
      const cols: Col<R>[] = [
        { key: "n", label: "Dự án", width: 34, get: (r) => r.name },
        { key: "t", label: "Số việc", type: "int", get: (r) => r.tasks, total: String },
        { key: "p", label: "Số người", type: "int", get: (r) => r.people },
        { key: "h", label: "Giờ đã ghi", type: "dec", get: (r) => r.hours, total: formatHours },
        { key: "e", label: "Giờ dự kiến", type: "dec", get: (r) => r.est || null, total: formatHours },
        { key: "%", label: "Đã dùng", type: "pct", get: (r) => pct(r.all, r.est) },
      ];
      const total = es.reduce((s, e) => s + e.hours, 0);
      const who = Array.from(new Set(es.map((e) => e.userId))).map((id) => ({ key: id, label: userById(id)?.name ?? "?", values: [es.filter((e) => e.userId === id).reduce((s, e) => s + e.hours, 0)] })).sort((a, b) => b.values[0] - a.values[0]);
      return make(cols, rows, (r) => r.name, [
        ["Tổng giờ", formatHours(total)],
        ["Số người ghi giờ", who.length],
        ["Trung bình mỗi người", who.length ? formatHours(total / who.length) : 0],
        ["Số lần ghi", es.length],
      ], { title: "Giờ làm theo từng người", node: <Rows data={who.slice(0, 15)} series={[{ name: "Số giờ", color: "var(--chart-done)" }]} format={formatHours} /> });
    },
    budget: () => {
      // Ngân sách tính cả đời dự án, cột "Chi trong kỳ" theo khoảng thời gian đang chọn
      const rows = health
        .filter((h) => can.costs(me!, h.project) && (h.project.budget || h.spent))
        .map((h) => ({ h, period: costs.filter((c) => c.projectId === h.project.id && c.date >= range.from && c.date <= range.to).reduce((s, c) => s + c.amount, 0) }));
      type R = (typeof rows)[number];
      const cols: Col<R>[] = [
        { key: "p", label: "Dự án", width: 34, get: (r) => r.h.project.name },
        { key: "b", label: "Ngân sách (đ)", type: "int", width: 20, get: (r) => r.h.project.budget ?? null, total: formatMoney },
        { key: "k", label: "Chi trong kỳ (đ)", type: "int", width: 20, get: (r) => r.period, total: formatMoney },
        { key: "s", label: "Đã chi (đ)", type: "int", width: 20, get: (r) => r.h.spent, total: formatMoney },
        { key: "r", label: "Còn lại (đ)", type: "int", width: 20, get: (r) => (r.h.project.budget ? r.h.project.budget - r.h.spent : null), total: formatMoney },
        { key: "u", label: "% đã chi", type: "pct", get: (r) => r.h.budgetPct },
        { key: "a", label: "Tiến độ", type: "pct", get: (r) => r.h.progress },
      ];
      const budget = rows.reduce((s, r) => s + (r.h.project.budget ?? 0), 0);
      const spent = rows.reduce((s, r) => s + r.h.spent, 0);
      const over = rows.filter((r) => (r.h.budgetPct ?? 0) > r.h.progress + 15).length;
      return make(cols, rows, (r) => r.h.project.id, [
        ["Tổng ngân sách", shortMoney(budget)],
        ["Đã chi", shortMoney(spent)],
        ["Tỷ lệ đã chi", `${pct(spent, budget) ?? 0}%`],
        ["Dự án chi nhanh hơn tiến độ", over, over > 0],
      ], {
        title: "Phần trăm đã chi so với tiến độ",
        node: <Rows data={rows.map((r) => ({ key: r.h.project.id, label: r.h.project.name, values: [r.h.budgetPct ?? 0, r.h.progress] }))} series={[{ name: "Ngân sách đã chi", color: "var(--chart-review)" }, { name: "Tiến độ", color: "var(--chart-done)" }]} format={(n) => `${n}%`} />,
      });
    },
  };
  const r = build[key]();
  const asOfToday = key === "progress" || key === "load";

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Báo cáo"
          desc="6 báo cáo có sẵn, in ra giấy A4 hoặc xuất Excel một lần bấm"
          actions={
            <>
              <Button size="sm" className="h-9" onClick={() => window.print()}>
                <Printer size={15} /> In
              </Button>
              <Button size="sm" className="h-9" onClick={r.exportXlsx}>
                <FileSpreadsheet size={15} /> Xuất Excel
              </Button>
            </>
          }
        />
        <div className="filters mb-4 flex flex-wrap items-center gap-2">
          {!asOfToday && range.control}
          <ProjectSelect office={key !== "progress" && key !== "budget"} />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="no-print flex gap-1 overflow-x-auto p-2 thin-scroll lg:block lg:space-y-0.5">
          {menu.map((m) => (
            <button key={m.key} onClick={() => setKey(m.key)} className={clsx("flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-left text-sm font-medium lg:w-full lg:whitespace-normal", key === m.key ? "bg-brand-100 text-brand-700 dark:bg-brand-700/40 dark:text-white" : "text-ink-soft hover:bg-muted hover:text-ink")}>
              <m.icon size={16} className="shrink-0" /> <span className="flex-1">{m.label}</span> <ChevronRight size={14} className="hidden lg:block" />
            </button>
          ))}
        </Card>
        <section className="print-area min-w-0 space-y-4">
          <div>
            <h2 className="text-lg font-bold">{cur.label}</h2>
            <p className="num text-sm text-ink-soft">
              {cur.desc}. {asOfToday ? `Tính tới ${formatDate(today, true)}` : range.label}
            </p>
            <p className="hidden text-xs print:block">
              {APP_NAME}, in ngày {formatDate(today, true)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 print:grid-cols-4">
            {r.tiles.map(([label, value, bad]) => (
              <Card key={label} className="p-4">
                <div className="text-xs text-ink-soft">{label}</div>
                <div className={clsx("num mt-1 text-2xl font-bold", bad && "text-red-600 dark:text-red-400")}>{value}</div>
              </Card>
            ))}
          </div>
          {r.chart && (
            <Card className="break-inside-avoid">
              <CardTitle>{r.chart.title}</CardTitle>
              <div className="p-4">{r.chart.node}</div>
            </Card>
          )}
          {r.table}
        </section>
      </div>
    </>
  );
}

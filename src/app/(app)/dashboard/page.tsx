"use client";

import clsx from "clsx";
import { AlertTriangle, Building2, CalendarDays, ChartColumn, ChartPie, CheckCircle2, ChevronLeft, ChevronRight, Flag, Hourglass, Medal, PlayCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { Columns, Donut, Rows } from "@/components/charts";
import { endNote, peopleOf, ScheduleBadge, scheduleTone, useProjectHealth } from "@/components/project-bits";
import { DecisionPanel } from "@/components/decision-panel";
import { Avatar, AvatarStack, Button, Card, CardTitle, EmptyState, Input, ProgressBar, Ring, Segmented } from "@/components/ui";
import { STATUS_COLOR, STATUS_LABEL, STATUS_ORDER, WEEKDAY_SHORT } from "@/lib/constants";
import { addDays, addMonths, diffDays, endOfMonth, endOfQuarter, formatDate, monthLabel, startOfMonth, startOfQuarter, startOfWeek } from "@/lib/dates";
import { shortMoney } from "@/lib/money";
import type { ProjectHealth } from "@/lib/projects";
import { setPendingQuick, type QuickJump } from "@/lib/quick-filter";
import { can } from "@/lib/rbac";
import { computeStats, finishedAt, isOpen, isOverdue } from "@/lib/tasks";
import type { Task, TaskStatus } from "@/lib/types";

type Period = "week" | "month" | "quarter" | "year" | "custom";

export default function DashboardPage() {
  const { scoped, users, today, me, reviewQueue, projectFilter } = useApp();
  const health = useProjectHealth((p) => projectFilter === "all" || p.id === projectFilter);
  const [period, setPeriod] = useState<Period>("month");
  const [custom, setCustom] = useState({ from: startOfMonth(today), to: endOfMonth(today) });

  const [from, to] =
    period === "week"
      ? [startOfWeek(today), addDays(startOfWeek(today), 6)]
      : period === "month"
        ? [startOfMonth(today), endOfMonth(today)]
        : period === "quarter"
          ? [startOfQuarter(today), endOfQuarter(today)]
          : period === "year"
            ? [today.slice(0, 4) + "-01-01", today.slice(0, 4) + "-12-31"]
            : [custom.from, custom.to];

  const s = useMemo(() => computeStats(scoped, users, from, to, today), [scoped, users, from, to, today]);
  // Kỳ liền trước cùng độ dài để so sánh, ví dụ tháng 12 so với tháng 11
  const [pFrom, pTo, pLabel] =
    period === "month"
      ? [addMonths(from, -1), addDays(from, -1), "tháng trước"]
      : period === "quarter"
        ? [addMonths(from, -3), addDays(from, -1), "quý trước"]
        : period === "year"
          ? [addMonths(from, -12), addDays(from, -1), "năm trước"]
          : [addDays(from, -(diffDays(to, from) + 1)), addDays(from, -1), period === "week" ? "tuần trước" : "kỳ trước"];
  // So số việc làm xong (theo ngày bấm Hoàn thành) với cùng số ngày của kỳ trước:
  // ngày 13/12 thì so 1/12 – 13/12 với 1/11 – 13/11, không so với cả tháng 11
  const curEnd = today < to ? today : to;
  const pEnd = [pTo, addDays(pFrom, diffDays(curEnd, from))].sort()[0];
  const doneIn = (a: string, b: string) => scoped.filter((t) => t.status === "done" && t.completedAt && t.completedAt.slice(0, 10) >= a && t.completedAt.slice(0, 10) <= b).length;
  const curDone = doneIn(from, curEnd);
  const prevDone = doneIn(pFrom, pEnd);
  const doneNote =
    curEnd < from
      ? undefined
      : prevDone === 0
        ? curDone
          ? `cùng kỳ ${pLabel}: 0 việc`
          : undefined
        : `${curDone >= prevDone ? "↑" : "↓"} ${Math.abs(Math.round(((curDone - prevDone) / prevDone) * 100))}% việc xong so với cùng kỳ ${pLabel}`;
  const router = useRouter();
  const openList = (f: QuickJump) => {
    setPendingQuick(f);
    router.push("/tasks");
  };

  const hour = new Date().getHours();
  const todayText = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long" });
  const dueToday = scoped.filter((t) => isOpen(t) && t.dueDate === today).length;
  const review = scoped.filter((t) => t.status === "review");
  const lateDays = Math.max(0, ...scoped.filter((t) => isOverdue(t, today)).map((t) => diffDays(finishedAt(t)?.slice(0, 10) ?? today, t.dueDate!)));
  const doing = scoped.filter((t) => t.status === "in_progress").length;
  const doneAll = scoped.filter((t) => t.status === "done").length;
  const openAll = scoped.length - doneAll;
  const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
  const active = health.filter((h) => h.project.status === "active");
  const avg = active.length ? Math.round(active.reduce((x, h) => x + h.progress, 0) / active.length) : 0;
  const worst = active.find((h) => h.health !== "green") ?? active[0];

  // Việc tạo mới và hoàn thành 6 tuần gần nhất
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(startOfWeek(today), (i - 5) * 7)).map((w) => {
    const e = addDays(w, 6);
    const hit = (d?: string | null) => !!d && d.slice(0, 10) >= w && d.slice(0, 10) <= e;
    return { label: formatDate(w), tip: `Tuần ${formatDate(w)} – ${formatDate(e)}`, values: [scoped.filter((t) => hit(t.createdAt)).length, scoped.filter((t) => hit(t.completedAt)).length] };
  });

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft first-letter:uppercase">{todayText}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">
            Chào buổi {hour < 11 ? "sáng" : hour < 14 ? "trưa" : hour < 18 ? "chiều" : "tối"}, {me!.name}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Hôm nay có <b className="text-ink">{dueToday} việc tới hạn</b>, <b className="text-ink">{s.overdue} việc quá hạn</b> và <b className="text-ink">{reviewQueue.length} việc chờ bạn duyệt</b>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi strong icon={Building2} label="Dự án đang chạy" value={active.length} note="Tiến độ trung bình" ring={avg} onClick={() => router.push("/projects")} />
        <Kpi icon={PlayCircle} color="var(--chart-doing)" label="Đang làm" value={doing} note={`Trên ${openAll} việc đang mở`} ring={share(doing, openAll)} onClick={() => openList("open:in_progress")} />
        <Kpi icon={AlertTriangle} color="var(--chart-late)" label="Quá hạn" value={s.overdue} note={lateDays ? `Lâu nhất ${lateDays} ngày` : "Không có việc trễ"} ring={share(s.overdue, openAll)} onClick={() => openList("overdue")} />
        <Kpi icon={Hourglass} color="var(--chart-review)" label="Chờ duyệt" value={review.length} note={`${s.due7} việc tới hạn trong 7 ngày`} ring={share(review.length, openAll)} onClick={() => openList("open:review")} />
        <Kpi icon={CheckCircle2} color="var(--chart-done)" label="Hoàn thành" value={doneAll} note={`Trên ${scoped.length} việc`} ring={share(doneAll, scoped.length)} onClick={() => openList("open:done")} className="col-span-2 md:col-span-1" />
      </div>

      <DecisionPanel health={active} />

      {active.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[300px_1fr]">
          {worst && <Attention h={worst} today={today} onOpen={() => router.push(`/projects/${worst.project.id}`)} costOk={can.costs(me!, worst.project)} />}
          <Card>
            <CardTitle icon={Building2} action={<span className="hidden text-xs text-ink-soft sm:inline">Vạch đứng là mức cần đạt hôm nay</span>}>
              Tiến độ dự án
            </CardTitle>
            <div className="divide-y divide-line">
              {active.slice(0, 5).map((h) => (
                <ProjectRow key={h.project.id} h={h} today={today} costOk={can.costs(me!, h.project)} onOpen={() => router.push(`/projects/${h.project.id}`)} />
              ))}
            </div>
          </Card>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardTitle icon={ChartPie}>Trạng thái công việc</CardTitle>
          <div className="p-4">
            <Donut
              label="Tổng việc"
              parts={(["done", "review", "in_progress", "on_hold", "todo"] as const).map((st) => ({ key: st, name: STATUS_LABEL[st], color: STATUS_COLOR[st], value: scoped.filter((t) => t.status === st).length }))}
              onPick={(k) => openList(`open:${k as TaskStatus}`)}
            />
          </div>
        </Card>
        <Card>
          <CardTitle icon={ChartColumn}>Việc tạo mới và hoàn thành</CardTitle>
          <div className="p-4">
            <Columns data={weeks} series={[{ name: "Tạo mới", color: "var(--chart-idle)" }, { name: "Hoàn thành", color: "var(--chart-done)" }]} height={210} />
          </div>
        </Card>
        <MiniCalendar tasks={scoped} />
      </div>

      <div className="mb-4 mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Hiệu quả theo kỳ</h2>
          <p className="num text-sm text-ink-soft">
            {formatDate(from, true)} – {formatDate(to, true)}
            {doneNote && ` · ${doneNote}`}
          </p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Segmented
            value={period}
            onChange={setPeriod}
            options={[
              { value: "week", label: "Tuần này" },
              { value: "month", label: "Tháng này" },
              { value: "quarter", label: "Quý này" },
              { value: "year", label: "Năm nay" },
              { value: "custom", label: "Tùy chỉnh" },
            ]}
          />
          {period === "custom" && (
            <div className="flex items-center gap-1">
              <Input type="date" className="h-9 w-auto py-1" value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} />
              <span className="text-ink-soft">–</span>
              <Input type="date" className="h-9 w-auto py-1" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardTitle>Tiến độ tổng</CardTitle>
          <div className="grid gap-6 p-4">
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-soft">Tiến độ bình quân</span>
                <span className="text-2xl font-bold">{s.progress}%</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={s.progress} />
              </div>
              <p className="mt-2 text-xs text-ink-soft">
                {s.done}/{s.total} việc hoàn thành, việc dở dang tính theo checklist.
              </p>
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-soft">Hoàn thành đúng hạn</span>
                <span className="text-2xl font-bold">{s.onTimeRate === null ? "—" : `${s.onTimeRate}%`}</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={s.onTimeRate ?? 0} tone="green" />
              </div>
              <p className="mt-2 text-xs text-ink-soft">Tỷ lệ việc xong trước hoặc đúng hạn chót.</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Dự báo khối lượng {monthLabel(addMonths(startOfMonth(today), 1)).toLowerCase()}</CardTitle>
          <div className="p-4">
            <Columns data={s.forecast.map((f) => ({ label: f.label, tip: `Tuần từ ${f.label}`, values: [f.count] }))} series={[{ name: "Việc đến hạn", color: "var(--chart-done)" }]} height={132} />
            <p className="mt-2 text-xs text-ink-soft">Số việc đến hạn theo tuần, gồm cả các kỳ việc định kỳ sẽ tự sinh.</p>
          </div>
        </Card>
        <Card>
          <CardTitle>Phân bổ việc theo phòng ban</CardTitle>
          <div className="p-4">
            <Rows stacked data={s.departments.map((d) => ({ key: d.name, label: d.name, values: STATUS_ORDER.map((st) => d[st]) }))} series={STATUS_ORDER.map((st) => ({ name: STATUS_LABEL[st], color: STATUS_COLOR[st] }))} />
          </div>
        </Card>
      </div>

      <div className="mt-4">
        {can.viewReports(me!) && (
          <Card>
            <CardTitle icon={Medal} action={<Link href="/reports" className="text-xs font-semibold text-brand-text hover:underline">Xem báo cáo</Link>}>
              Bảng xếp hạng hiệu suất
            </CardTitle>
            <div className="grid md:grid-cols-2 md:gap-x-6 xl:grid-cols-3">
              {s.leaderboard.length === 0 && (
                <div className="p-4">
                  <EmptyState text="Chưa có dữ liệu trong kỳ" />
                </div>
              )}
              {s.leaderboard.slice(0, 9).map((r, i) => (
                <div key={r.user.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5">
                  <span className={clsx("flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold", i < 3 ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" : "text-ink-soft")}>
                    {i < 3 ? <Medal size={15} /> : i + 1}
                  </span>
                  <Avatar user={r.user} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{r.user.name}</div>
                    <div className="text-xs text-ink-soft">
                      Xong {r.done} · Đúng hạn {r.onTime} · Đang mở {r.open}
                      {r.overdue > 0 && <span className="text-red-600 dark:text-red-400"> · Quá hạn {r.overdue}</span>}
                    </div>
                  </div>
                  <span className="text-sm font-bold" title="Điểm = Xong×10 + Đúng hạn×5 − Quá hạn×5">
                    {r.score}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

      </div>
    </>
  );
}

const shadow = "0 1px 2px rgb(0 0 0 / 0.35)";

/** Dự án đáng lo nhất: đèn đỏ trước, rồi mốc chậm nhiều ngày nhất */
function Attention({ h, today, onOpen, costOk }: { h: ProjectHealth; today: string; onOpen: () => void; costOk: boolean }) {
  const p = h.project;
  const left = p.endDate ? diffDays(p.endDate, today) : null;
  const bad = h.health !== "green";
  return (
    <button onClick={onOpen} className="photo-cover relative min-h-64 overflow-hidden rounded-2xl text-left text-white shadow-card">
      <span className={clsx("absolute inset-0 bg-linear-to-b", bad ? "from-[#8a5410]/70 via-[#6b3f0a]/80 to-[#3d2405]/95" : "from-brand-600/70 to-steel-900/95")} />
      <span className="relative flex h-full flex-col p-5" style={{ textShadow: shadow }}>
        <span className="flex items-center justify-between gap-2">
          <span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold", bad ? "bg-red-100 text-red-800" : "bg-white/20")} style={{ textShadow: "none" }}>
            {bad ? "Cần chú ý nhất" : "Đang ổn"}
          </span>
          <Flag size={18} />
        </span>
        <span className="mt-auto pt-8 text-lg font-bold leading-snug">{p.name}</span>
        <span className="mt-2 grid grid-cols-2 gap-3">
          <span>
            <b className="num block text-xl">{left === null ? "–" : `${Math.abs(left)} ngày`}</b>
            <span className="text-xs text-white/85">{left !== null && left < 0 ? "quá hạn bàn giao" : "tới hạn bàn giao"}</span>
          </span>
          <span>
            <b className="num block text-xl">{costOk && h.budgetPct !== null ? `${h.budgetPct}%` : `${h.progress}%`}</b>
            <span className="text-xs text-white/85">{costOk && h.budgetPct !== null ? "ngân sách đã chi" : "tiến độ"}</span>
          </span>
        </span>
        <span className="mt-3 text-sm">{h.reasons[0] ?? `Còn ${h.open} việc chưa xong`}</span>
        <span className="mt-3 rounded-xl border border-white/40 bg-white/15 py-2 text-center text-sm font-semibold backdrop-blur-sm">Mở dự án</span>
      </span>
    </button>
  );
}

function ProjectRow({ h, today, costOk, onOpen }: { h: ProjectHealth; today: string; costOk: boolean; onOpen: () => void }) {
  const { userById } = useApp();
  const p = h.project;
  return (
    <button onClick={onOpen} className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 text-left hover:bg-muted/60 lg:grid-cols-[auto_minmax(0,1.6fr)_96px_minmax(0,1.2fr)_92px_auto_84px]">
      <span className="flex size-10 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: p.color }}>
        {p.code}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{p.name}</span>
        <span className="block truncate text-xs text-ink-soft">{p.client}</span>
      </span>
      <span>
        <ScheduleBadge value={h.schedule} />
      </span>
      <span className="col-span-3 flex items-center gap-3 lg:col-span-1">
        <ProgressBar value={h.progress} mark={h.expected} tone={scheduleTone(h.schedule)} />
        <b className="num w-10 text-right text-sm">{h.progress}%</b>
      </span>
      <span className="num hidden text-xs lg:block">
        <b className="block text-sm">{formatDate(p.endDate, true)}</b>
        <span className="text-ink-soft">{endNote(p, today)}</span>
      </span>
      <span className="hidden lg:block">
        <AvatarStack users={peopleOf(p).map(userById)} max={2} />
      </span>
      <span className="num hidden text-right text-xs lg:block">
        {costOk && (
          <>
            <b className="block text-sm">{shortMoney(h.spent)}</b>
            <span className="text-ink-soft">{p.budget ? `/ ${shortMoney(p.budget)}` : "đã chi"}</span>
          </>
        )}
      </span>
    </button>
  );
}

/** Tháng này: ngày có việc quá hạn tô đỏ, ngày có việc tới hạn tô xanh. Bấm một ngày để xem việc */
function MiniCalendar({ tasks }: { tasks: Task[] }) {
  const { today, openTask } = useApp();
  const [month, setMonth] = useState(startOfMonth(today));
  const [day, setDay] = useState(today);
  const byDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    tasks.forEach((t) => t.dueDate && m.set(t.dueDate, [...(m.get(t.dueDate) ?? []), t]));
    return m;
  }, [tasks]);
  const first = startOfWeek(month);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i)).filter((d, i) => i < 35 || d <= endOfMonth(month));
  const list = byDay.get(day) ?? [];
  return (
    <Card className="md:col-span-2 xl:col-span-1">
      <CardTitle
        icon={CalendarDays}
        action={
          <span className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => setMonth(addMonths(month, -1))} aria-label="Tháng trước">
              <ChevronLeft size={15} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMonth(addMonths(month, 1))} aria-label="Tháng sau">
              <ChevronRight size={15} />
            </Button>
            <Link href="/calendar" className="text-xs font-semibold text-brand-text hover:underline">
              Xem lịch
            </Link>
          </span>
        }
      >
        {monthLabel(month)}
      </CardTitle>
      <div className="p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <span key={d} className="py-1 text-ink-soft">
              {WEEKDAY_SHORT[d]}
            </span>
          ))}
          {cells.map((d) => {
            const ts = byDay.get(d) ?? [];
            const late = ts.some((t) => isOverdue(t, today) && isOpen(t));
            const open = ts.some(isOpen);
            return (
              <button
                key={d}
                onClick={() => setDay(d)}
                title={ts.length ? `${ts.length} việc tới hạn` : undefined}
                className={clsx(
                  "num h-9 rounded-lg font-medium transition",
                  d.slice(0, 7) !== month.slice(0, 7) && "opacity-35",
                  d === today ? "bg-brand-600 font-bold text-white" : late ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" : open ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" : "hover:bg-muted",
                  d === day && "outline-2 outline-offset-1 outline-brand-500",
                )}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <div className="mt-3 border-t border-line pt-2">
          <div className="text-xs font-semibold text-ink-soft">
            {formatDate(day)}: {list.length ? `${list.length} việc tới hạn` : "không có việc tới hạn"}
          </div>
          {list.slice(0, 3).map((t) => (
            <button key={t.id} onClick={() => openTask(t.id)} className="mt-1 flex w-full items-center gap-2 text-left text-sm hover:text-brand-text">
              <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[t.status] }} /> <span className="truncate">{t.title}</span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Kpi({ icon: Icon, label, value, note, ring, color = "#fff", strong, onClick, className }: { icon: LucideIcon; label: string; value: number; note: string; ring: number; color?: string; strong?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={clsx("flex flex-col rounded-2xl p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-lg", strong ? "bg-linear-to-br from-brand-500 to-steel-900 text-white" : "border border-line bg-surface", className)}
    >
      <span className="flex items-center gap-2 text-sm font-medium">
        <span className="flex size-7 items-center justify-center rounded-lg" style={{ background: strong ? "rgb(255 255 255 / 0.18)" : `color-mix(in srgb, ${color} 14%, transparent)`, color }}>
          <Icon size={16} />
        </span>
        {label}
      </span>
      <span className="mt-2 flex w-full flex-1 items-start justify-between gap-2">
        <span className="min-w-0">
          <b className="num block text-3xl leading-none">{value}</b>
          <span className={clsx("mt-1.5 block text-xs", strong ? "text-white/85" : "text-ink-soft")}>{note}</span>
        </span>
        <Ring value={ring} color={color} light={strong} />
      </span>
    </button>
  );
}

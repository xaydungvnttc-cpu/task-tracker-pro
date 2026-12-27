"use client";

import clsx from "clsx";
import { ArrowLeft, CalendarDays, ChartGantt, Copy, FolderCheck, Gauge, KanbanSquare, List, ListTodo, Paperclip, Pencil, Plus, Timer, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/app-provider";
import { CalendarBoard } from "@/components/calendar-board";
import { ExportButton } from "@/components/data-table";
import { SearchBox } from "@/components/filters";
import { Gantt } from "@/components/gantt";
import { endNote, peopleOf, PhaseStrip, SampleNote, ScheduleBadge } from "@/components/project-bits";
import { ProjectDrawer } from "@/components/project-drawer";
import { DossierTab, MetricsTab, useProjectMetrics } from "@/components/project-insight";
import { CostsBook, FilesBook, HoursBook } from "@/components/records";
import { StatusBoard } from "@/components/status-board";
import { TaskTable, useTaskCols } from "@/components/task-table";
import { Avatar, AvatarStack, Button, Card, EmptyState, Segmented, Select } from "@/components/ui";
import { ROLE_LABEL, STATUS_LABEL, STATUS_ORDER } from "@/lib/constants";
import { diffDays, formatDate } from "@/lib/dates";
import { formatHours, shortMoney } from "@/lib/money";
import { templateFromProject } from "@/lib/project-templates";
import type { MetricLink } from "@/lib/metrics";
import { PROJECT_TAB_KEY, projectPhases } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { applyScope, hoursOf, isOpen, isOverdue } from "@/lib/tasks";
import { plain } from "@/lib/text";
import type { Project, Task, TaskStatus } from "@/lib/types";

type Tab = "tasks" | "metrics" | "dossier" | "files" | "hours" | "costs" | "people";
type View = "list" | "board" | "calendar" | "gantt";
const VIEW_KEY = "ttc:cach-xem-du-an";

export default function ProjectPage() {
  const id = decodeURIComponent(String(useParams().id ?? ""));
  const { projects } = useApp();
  const p = projects.find((x) => x.id === id);
  if (!p)
    return (
      <div className="space-y-4">
        <EmptyState text="Không tìm thấy dự án, hoặc bạn chưa được thêm vào dự án này" />
        <Link href="/projects" className="text-sm font-semibold text-brand-text hover:underline">
          Về danh sách dự án
        </Link>
      </div>
    );
  return <ProjectView key={p.id} p={p} />;
}

function ProjectView({ p }: { p: Project }) {
  const { tasks, me, today, userById, scope, newTask, saveTemplate, toast } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("tasks");
  const tabsRef = useRef<HTMLDivElement>(null);
  const [view, setViewState] = useState<View>(() => (typeof localStorage !== "undefined" && (localStorage.getItem(VIEW_KEY) as View)) || "list");
  const [phase, setPhase] = useState<string | null>(null);
  const [status, setStatus] = useState<TaskStatus | "open" | "late" | "directive" | "">("");
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(false);
  // Bấm từ Báo cáo thì mở thẳng mục cần xem
  useEffect(() => {
    const t = sessionStorage.getItem(PROJECT_TAB_KEY) as Tab | null;
    sessionStorage.removeItem(PROJECT_TAB_KEY);
    if (t) setTab(t);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const all = tasks.filter((t) => t.projectId === p.id);
  const metrics = useProjectMetrics(p);
  const h = metrics.health;
  const phases = projectPhases(p, all, today);
  const seesCost = can.costs(me!, p);
  const people = peopleOf(p);
  const inPhase = phases.find((f) => f.milestone.id === phase)?.tasks;
  const list = applyScope(inPhase ?? all, scope, me)
    .filter((t) => (status === "open" ? t.status !== "done" : status === "late" ? isOverdue(t, today) : status === "directive" ? !!t.directive && t.status !== "done" : !status || t.status === status))
    .filter((t) => (!who || t.assigneeId === who) && plain(t.title).includes(plain(q)))
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const phaseOf = (t: Task) => phases.find((f) => f.tasks.includes(t))?.milestone.name ?? "";
  const cols = useTaskCols(phaseOf);
  const canAdd = can.createTask(me!) && p.status !== "done";

  /** Bấm một chỉ số: mở đúng phần số liệu gốc, đã lọc sẵn */
  const openMetric = (l: MetricLink) => {
    if (l === "edit") return can.editProject(me!, p) ? setEditing(true) : toast("Chỉ Quản trị, Quản lý, GĐDA, CHT được sửa thông tin dự án", "error");
    if (l === "costs" || l === "hours" || l === "dossier") setTab(l);
    else {
      setPhase(null);
      setWho("");
      setQ(typeof l === "object" ? l.find : "");
      setStatus(l === "late" || l === "review" || l === "directive" ? l : "");
      setView(l === "milestones" ? "gantt" : "list");
      setTab("tasks");
    }
    tabsRef.current?.scrollIntoView({ block: "start" });
  };

  const saveAsTemplate = async () => {
    const t = templateFromProject(p, tasks, me!.id, diffDays);
    if (!t) return toast("Dự án chưa có ngày khởi công nên chưa lưu thành mẫu được", "error");
    if (await saveTemplate(t)) toast(`Đã lưu mẫu với ${t.milestones.length} mốc, ${t.tasks.length} việc. Xem ở Mẫu & lặp lại`, "success");
  };

  const tabs: { value: Tab; label: string; icon: LucideIcon }[] = [
    { value: "tasks", label: "Công việc", icon: ListTodo },
    { value: "metrics", label: "Chỉ số", icon: Gauge },
    { value: "dossier", label: "Hồ sơ, biểu mẫu", icon: FolderCheck },
    { value: "files", label: "Tệp & link", icon: Paperclip },
    { value: "hours", label: "Giờ làm", icon: Timer },
    ...(seesCost ? [{ value: "costs" as const, label: "Chi phí", icon: Wallet }] : []),
    { value: "people", label: "Thành viên", icon: Users },
  ];
  const heroBtn = "border-transparent bg-white/95 text-steel-900 hover:bg-white";

  return (
    <>
      <section className="photo-cover relative mb-4 overflow-hidden rounded-3xl text-white shadow-card">
        <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, #0b3b2c 8%, #0b3b2ce0 45%, ${p.color}b0)` }} aria-hidden />
        <div className="relative p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <Link href="/projects" className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white">
              <ArrowLeft size={14} /> Tất cả dự án
            </Link>
            <div className="no-print flex flex-wrap gap-2">
              {can.editProject(me!, p) && (
                <Button size="sm" className={heroBtn} onClick={() => setEditing(true)}>
                  <Pencil size={14} /> Sửa
                </Button>
              )}
              {can.manageProjects(me!) && (
                <Button size="sm" className={heroBtn} onClick={saveAsTemplate}>
                  <Copy size={14} /> Lưu thành mẫu
                </Button>
              )}
              {canAdd && (
                <Button size="sm" variant="primary" onClick={() => newTask({ projectId: p.id })}>
                  <Plus size={15} /> Thêm việc
                </Button>
              )}
            </div>
          </div>
          <SampleNote projects={[p]} className="mt-2" />
          <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{p.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-white/85">
            <ScheduleBadge value={h.schedule} />
            <span>
              {p.code} · {p.client || "Chưa ghi Chủ đầu tư"}
            </span>
            <span className="num">
              {formatDate(p.startDate, true) || "?"} – {formatDate(p.endDate, true) || "?"} ({endNote(p, today)})
            </span>
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
            <Big value={`${h.progress}%`} label={`tiến độ, cần đạt ${h.expected}%`} />
            <Big value={`${h.done}/${h.total}`} label="việc xong" />
            <Big value={h.overdue} label="quá hạn" onClick={() => (setTab("tasks"), setStatus("late"))} />
            <Big value={formatHours(all.reduce((s, t) => s + hoursOf(t), 0))} label="giờ làm" onClick={() => setTab("hours")} />
            {seesCost && <Big value={shortMoney(h.spent)} label={p.budget ? `trên ${shortMoney(p.budget)}` : "đã chi"} onClick={() => setTab("costs")} />}
            <button onClick={() => setTab("people")} aria-label="Xem thành viên">
              <AvatarStack users={people.map(userById)} max={6} size={32} />
            </button>
          </div>
        </div>
      </section>
      {p.description && <p className="mb-3 text-sm text-ink-soft">{p.description}</p>}
      {h.reasons.length > 0 && p.status === "active" && (
        <p className="mb-3 rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          <b>Cần chú ý:</b> {h.reasons.join(" · ")}
        </p>
      )}
      <div className="mb-4">
        <PhaseStrip phases={phases} value={phase} onChange={(v) => (setPhase(v), setTab("tasks"))} />
      </div>

      <div ref={tabsRef} className="mb-3 flex scroll-mt-20 flex-wrap items-center justify-between gap-2">
        <Segmented value={tab} onChange={setTab} options={tabs} />
        {tab === "tasks" && (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "list", label: "Danh sách", icon: List },
              { value: "board", label: "Bảng", icon: KanbanSquare },
              { value: "calendar", label: "Lịch", icon: CalendarDays },
              { value: "gantt", label: "Gantt", icon: ChartGantt },
            ]}
          />
        )}
      </div>

      {tab === "tasks" && (
        <>
          <div className="filters mb-3 flex flex-wrap items-center gap-2">
            {view !== "board" && (
              <Select className="h-10 w-auto py-0 text-sm" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Trạng thái">
                <option value="">Mọi trạng thái</option>
                <option value="open">Chưa xong</option>
                <option value="late">Quá hạn</option>
                <option value="directive">Chỉ đạo chưa xong</option>
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            )}
            <Select className="h-10 w-auto max-w-48 py-0 text-sm" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Người làm">
              <option value="">Mọi người làm</option>
              {Array.from(new Set(all.map((t) => t.assigneeId))).map(userById).map((u) => u && (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
            <SearchBox value={q} onChange={setQ} placeholder="Tìm công việc…" />
            {phase && (
              <button className="rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white" onClick={() => setPhase(null)}>
                {phases.find((f) => f.milestone.id === phase)?.milestone.name} ✕
              </button>
            )}
            <div className="flex-1" />
            {view === "list" && <ExportButton filename={`cong-viec-${p.code.toLowerCase()}`} title={`Công việc dự án ${p.name}`} note={`Tính tới ${formatDate(today, true)}`} cols={cols} rows={list} />}
          </div>
          {view === "list" && <TaskTable tasks={list} phaseOf={phaseOf} />}
          {view === "board" && <StatusBoard tasks={list} />}
          {view === "calendar" && <CalendarBoard tasks={list} />}
          {view === "gantt" && <Gantt tasks={list} project={p} />}
        </>
      )}
      {tab === "metrics" && <MetricsTab p={p} m={metrics} onOpen={openMetric} />}
      {tab === "dossier" && <DossierTab p={p} m={metrics} />}
      {tab === "files" && <FilesBook project={p} />}
      {tab === "hours" && <HoursBook project={p} />}
      {tab === "costs" && <CostsBook project={p} />}
      {tab === "people" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {people.map((uid) => {
            const u = userById(uid);
            if (!u) return null;
            const mine = all.filter((t) => t.assigneeId === uid);
            return (
              <Card key={uid} className="p-4">
                <div className="flex items-center gap-3">
                  <Avatar user={u} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{u.name}</div>
                    <div className="truncate text-xs text-ink-soft">{u.title || ROLE_LABEL[u.role]}</div>
                  </div>
                  {(uid === p.directorId || uid === p.siteManagerId) && <span className="whitespace-nowrap rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white">{uid === p.directorId ? "Giám đốc dự án" : "Chỉ huy trưởng"}</span>}
                </div>
                <button className="mt-3 grid w-full grid-cols-4 gap-2 text-center" onClick={() => (setWho(uid), setStatus(""), setTab("tasks"))} title="Xem việc của người này trong dự án">
                  <Mini value={mine.filter((t) => t.status === "done").length} label="đã xong" />
                  <Mini value={mine.filter(isOpen).length} label="đang mở" />
                  <Mini value={mine.filter((t) => isOverdue(t, today)).length} label="quá hạn" bad />
                  <Mini value={formatHours(mine.reduce((s, t) => s + hoursOf(t), 0))} label="giờ" />
                </button>
              </Card>
            );
          })}
        </div>
      )}
      {editing && <ProjectDrawer project={p} onClose={() => setEditing(false)} onDeleted={() => router.push("/projects")} />}
    </>
  );
}

function Big({ value, label, onClick }: { value: string | number; label: string; onClick?: () => void }) {
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className="text-left enabled:hover:underline">
      <b className="num block text-2xl leading-none sm:text-[28px]">{value}</b>
      <span className="mt-1 block text-xs text-white/80">{label}</span>
    </button>
  );
}

function Mini({ value, label, bad }: { value: string | number; label: string; bad?: boolean }) {
  return (
    <span className="rounded-xl bg-muted py-2">
      <b className={clsx("num block text-sm", bad && Number(value) > 0 && "text-red-600 dark:text-red-400")}>{value}</b>
      <span className="text-[11px] text-ink-soft">{label}</span>
    </span>
  );
}

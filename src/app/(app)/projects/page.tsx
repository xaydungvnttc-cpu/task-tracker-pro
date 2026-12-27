"use client";

import clsx from "clsx";
import { FolderKanban, LayoutGrid, Plus, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { DataTable, ExportButton, type Col } from "@/components/data-table";
import { SearchBox } from "@/components/filters";
import { endNote, peopleOf, ScheduleBadge, scheduleTone, useProjectHealth } from "@/components/project-bits";
import { blankProject, ProjectDrawer } from "@/components/project-drawer";
import { AvatarStack, Button, Card, EmptyState, PageHeader, ProgressBar, Segmented, Select } from "@/components/ui";
import { PROJECT_STATUS_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { shortMoney } from "@/lib/money";
import { SCHEDULE_LABEL, type ProjectHealth } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { plain } from "@/lib/text";
import type { Project, ProjectStatus } from "@/lib/types";

/** Danh sách dự án dạng thẻ hoặc bảng, bấm vào mở trang dự án */
export default function ProjectsPage() {
  const { me, projects, userById, today } = useApp();
  const router = useRouter();
  const [creating, setCreating] = useState<Project | null>(null);
  const [tpl, setTpl] = useState("");
  const [view, setView] = useState<"card" | "table">("card");
  const [status, setStatus] = useState<ProjectStatus | "">("");
  const [q, setQ] = useState("");
  const list = useProjectHealth((p) => (!status || p.status === status) && plain(`${p.code} ${p.name} ${p.client}`).includes(plain(q)));
  const open = (h: ProjectHealth) => router.push(`/projects/${h.project.id}`);
  const seesCost = (h: ProjectHealth) => can.costs(me!, h.project);

  // Bấm "Dùng mẫu" ở trang Mẫu & lặp lại thì mở sẵn ô thêm dự án
  useEffect(() => {
    const id = sessionStorage.getItem("ttc-mau-du-an");
    if (!id) return;
    sessionStorage.removeItem("ttc-mau-du-an");
    setTpl(id);
    setCreating(blankProject(projects.length));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cols: Col<ProjectHealth>[] = [
    { key: "name", label: "Dự án", width: 36, get: (h) => h.project.name, render: (h) => (
      <span className="flex sm:min-w-52 items-center gap-2.5">
        <CodeChip p={h.project} />
        <span className="min-w-0">
          <span className="block font-semibold">{h.project.name}</span>
          <span className="block text-xs text-ink-soft">{h.project.client}</span>
        </span>
      </span>
    ) },
    { key: "sch", label: "So với lịch", width: 14, get: (h) => SCHEDULE_LABEL[h.schedule], render: (h) => <ScheduleBadge value={h.schedule} /> },
    { key: "pct", label: "Tiến độ", type: "pct", get: (h) => h.progress, render: (h) => <span className="flex w-36 items-center gap-2"><ProgressBar value={h.progress} mark={h.expected} tone={scheduleTone(h.schedule)} /> <span className="w-9">{h.progress}%</span></span> },
    { key: "expected", label: "Cần đạt", type: "pct", get: (h) => h.expected },
    { key: "done", label: "Việc xong", type: "int", get: (h) => h.done, render: (h) => `${h.done}/${h.total}` },
    { key: "late", label: "Quá hạn", type: "int", get: (h) => h.overdue, render: (h) => <span className={clsx(h.overdue && "font-semibold text-red-600 dark:text-red-400")}>{h.overdue}</span> },
    { key: "end", label: "Bàn giao", type: "date", get: (h) => h.project.endDate },
    { key: "budget", label: "Ngân sách đã chi", type: "pct", get: (h) => (seesCost(h) ? h.budgetPct : null) },
  ];

  return (
    <>
      <PageHeader
        title="Dự án"
        desc={`${list.length} dự án. Vạch đứng trên thanh tiến độ là mức cần đạt hôm nay theo hợp đồng.`}
        actions={
          <>
            <ExportButton filename="du-an" title="Danh sách dự án" note={`Tính tới ${formatDate(today, true)}`} cols={cols} rows={list} />
            {can.manageProjects(me!) && (
              <Button variant="primary" onClick={() => (setTpl(""), setCreating(blankProject(projects.length)))}>
                <Plus size={16} /> Thêm dự án
              </Button>
            )}
          </>
        }
      />
      <div className="filters mb-4 flex flex-wrap items-center gap-2">
        <Segmented value={view} onChange={setView} options={[{ value: "card", label: "Thẻ", icon: LayoutGrid }, { value: "table", label: "Bảng", icon: Table2 }]} />
        <Select className="h-10 w-auto py-0" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus | "")} aria-label="Trạng thái dự án">
          <option value="">Mọi trạng thái</option>
          {(Object.keys(PROJECT_STATUS_LABEL) as ProjectStatus[]).map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <SearchBox value={q} onChange={setQ} placeholder="Tìm tên, mã, Chủ đầu tư…" />
      </div>
      {list.length === 0 && <EmptyState text="Không có dự án phù hợp" />}
      {view === "table" && list.length > 0 && <DataTable cols={cols} rows={list} rowKey={(h) => h.project.id} onRow={open} empty="" minWidth={980} />}
      {view === "card" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((h) => {
            const p = h.project;
            return (
              <Card key={p.id} className={clsx("overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg", p.status === "done" && "opacity-75")}>
                <button className="block w-full text-left" onClick={() => open(h)}>
                  <div className="photo-cover relative h-24">
                    <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, ${p.color} 10%, ${p.color}99 60%, ${p.color}40)` }} />
                    <div className="relative flex h-full items-start justify-between p-3.5">
                      <span className="flex items-center gap-2 text-white">
                        <FolderKanban size={18} /> <b className="text-sm">{p.code}</b>
                      </span>
                      <ScheduleBadge value={h.schedule} />
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div>
                      <div className="font-bold leading-snug">{p.name}</div>
                      <div className="mt-0.5 truncate text-xs text-ink-soft">{p.client || "Chưa ghi Chủ đầu tư"}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <ProgressBar value={h.progress} mark={h.expected} tone={scheduleTone(h.schedule)} thick />
                      <b className="num text-sm">{h.progress}%</b>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <Stat value={`${h.done}/${h.total}`} label="việc xong" />
                      <Stat value={h.overdue} label="quá hạn" bad={h.overdue > 0} />
                      <Stat value={seesCost(h) && h.budgetPct !== null ? `${h.budgetPct}%` : "–"} label="ngân sách" bad={seesCost(h) && (h.budgetPct ?? 0) > 100} title={seesCost(h) ? `${shortMoney(h.spent)} / ${shortMoney(p.budget ?? 0)}` : undefined} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                      <AvatarStack users={peopleOf(p).map(userById)} max={4} />
                      <span className="num text-right">
                        {p.endDate && <b className="text-ink">{formatDate(p.endDate, true)}</b>} {endNote(p, today)}
                      </span>
                    </div>
                  </div>
                </button>
              </Card>
            );
          })}
        </div>
      )}
      {creating && <ProjectDrawer key={creating.id} project={creating} templateId={tpl} onClose={() => setCreating(null)} onSaved={(id) => router.push(`/projects/${id}`)} />}
    </>
  );
}

function CodeChip({ p }: { p: Project }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold text-white" style={{ background: p.color }}>
      {p.code}
    </span>
  );
}

function Stat({ value, label, bad, title }: { value: string | number; label: string; bad?: boolean; title?: string }) {
  return (
    <span className="rounded-xl bg-muted px-1 py-2" title={title}>
      <b className={clsx("num block text-sm", bad && "text-red-600 dark:text-red-400")}>{value}</b>
      <span className="text-[11px] text-ink-soft">{label}</span>
    </span>
  );
}

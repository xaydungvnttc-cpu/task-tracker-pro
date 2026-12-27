"use client";

import { Paperclip, Plus, Timer, Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { useApp } from "./app-provider";
import { Rows } from "./charts";
import { DataTable, ExportButton, type Col } from "./data-table";
import { CostDialog, IncomeDialog, TimeDialog } from "./entry-dialogs";
import { FileBox, FileIcon, FileLink } from "./files";
import { ProjectSelect, ProjectTag, SearchBox, useRange } from "./filters";
import { SampleNote, useSampleText } from "./project-bits";
import { Avatar, Button, Card, CardTitle, ConfirmButton, Modal, PageHeader, ProgressBar, Select } from "./ui";
import { collectFiles, type FileRow } from "@/lib/collect-files";
import { COST_CATEGORIES, OFFICE_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatSize, isStored, KIND_LABEL, kindOf, type FileKind } from "@/lib/files";
import { formatHours, formatMoney, shortMoney } from "@/lib/money";
import { applyProject } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { timeEntries, type TimeEntry } from "@/lib/tasks";
import { plain } from "@/lib/text";
import type { Cost, Project } from "@/lib/types";

/*
 * Ba sổ dùng chung: Tệp & link, Giờ làm, Chi phí.
 * Mở ở menu thì xem mọi dự án, mở trong một dự án (truyền project) thì chỉ hiện của dự án đó.
 */

function Person({ id }: { id: string | null }) {
  const { userById } = useApp();
  const u = userById(id);
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Avatar user={u} size={24} /> {u?.name ?? "–"}
    </span>
  );
}

function PersonSelect({ ids, value, onChange }: { ids: (string | null)[]; value: string; onChange: (v: string) => void }) {
  const { userById } = useApp();
  const list = Array.from(new Set(ids)).map(userById).filter((u) => !!u).sort((a, b) => a!.name.localeCompare(b!.name, "vi"));
  return (
    <Select className="no-print h-10 w-auto max-w-48 py-0 text-sm" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Người">
      <option value="">Mọi người</option>
      {list.map((u) => (
        <option key={u!.id} value={u!.id}>
          {u!.name}
        </option>
      ))}
    </Select>
  );
}

/** Tiêu đề: cả trang ở menu, hoặc chỉ hàng nút khi nằm trong một dự án */
function Head({ title, desc, actions, project }: { title: string; desc: string; actions: React.ReactNode; project?: Project }) {
  return project ? (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-ink-soft">{desc}</p>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  ) : (
    <PageHeader title={title} desc={desc} actions={actions} />
  );
}

/* ---------------- Tệp & link ---------------- */

export function FilesBook({ project }: { project?: Project }) {
  const { scoped, tasks, projects, costs, incomes, me, userById, openTask, projectById, projectFilter, saveProject } = useApp();
  const range = useRange("all");
  const [kind, setKind] = useState<FileKind | "">("");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const ps = project ? [project] : projects.filter((p) => projectFilter === "all" || p.id === projectFilter);
  const all = collectFiles(project ? tasks.filter((t) => t.projectId === project.id) : scoped, ps, [...costs, ...incomes].filter((c) => ps.some((p) => p.id === c.projectId)));
  const rows = all.filter(
    (r) =>
      (!kind || kindOf(r.link) === kind) &&
      (range.from === "0000-01-01" || (r.at.slice(0, 10) >= range.from && r.at.slice(0, 10) <= range.to)) &&
      plain(`${r.link.label} ${r.from} ${userById(r.by)?.name ?? ""}`).includes(plain(q)),
  );
  const uploads = rows.filter((r) => isStored(r.link)).length;
  const editable = ps.filter((p) => can.editProject(me!, p));

  const cols: Col<FileRow>[] = [
    { key: "name", label: "Tên", width: 38, get: (r) => r.link.label, render: (r) => (
      <span className="flex sm:min-w-52 items-center gap-2.5">
        <FileIcon link={r.link} /> <FileLink link={r.link} className="line-clamp-2 font-medium hover:text-brand-text hover:underline" />
      </span>
    ) },
    ...(project ? [] : [{ key: "project", label: "Dự án", width: 28, get: (r: FileRow) => projectById(r.projectId)?.name ?? OFFICE_LABEL, render: (r: FileRow) => <span className="block max-w-52"><ProjectTag id={r.projectId} /></span> }]),
    { key: "from", label: "Thuộc về", width: 40, get: (r) => r.from, render: (r) => (
      r.taskId ? (
        <button className="line-clamp-2 sm:min-w-44 text-left hover:text-brand-text hover:underline" onClick={() => openTask(r.taskId!)}>
          {r.from}
        </button>
      ) : (
        <span className="line-clamp-2 sm:min-w-44">{r.from}</span>
      )
    ) },
    { key: "size", label: "Dung lượng", type: "int", get: (r) => (r.link.size ? Math.max(1, Math.round(r.link.size / 1024)) : null), render: (r) => <span className="whitespace-nowrap">{formatSize(r.link.size)}</span> },
    { key: "by", label: "Người thêm", width: 22, get: (r) => userById(r.by)?.name ?? "", render: (r) => <Person id={r.by} /> },
    { key: "at", label: "Ngày thêm", type: "date", get: (r) => r.at.slice(0, 10) || null },
  ];
  return (
    <>
      <Head
        project={project}
        title="Tệp & link"
        desc={`${uploads.toLocaleString("vi-VN")} tệp tải lên, ${(rows.length - uploads).toLocaleString("vi-VN")} link từ việc, dự án và chứng từ chi phí`}
        actions={
          <>
            <ExportButton filename="tep-va-link" title="Danh sách tệp và link" note={range.label} cols={cols} rows={rows} />
            {editable.length > 0 && (
              <Button variant="primary" size="sm" className="h-9" onClick={() => setAdding(true)}>
                <Plus size={15} /> Thêm tệp & link
              </Button>
            )}
          </>
        }
      />
      <div className="filters mb-3 flex flex-wrap items-center gap-2">
        {range.control}
        {!project && <ProjectSelect />}
        <Select className="h-10 w-auto py-0 text-sm" value={kind} onChange={(e) => setKind(e.target.value as FileKind | "")} aria-label="Loại tệp">
          <option value="">Mọi loại</option>
          {(Object.keys(KIND_LABEL) as FileKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </Select>
        <SearchBox value={q} onChange={setQ} placeholder="Tìm tên tệp, tên việc…" />
      </div>
      <DataTable cols={cols} rows={rows} rowKey={(r) => r.key} empty="Chưa có tệp nào trong khoảng này" minWidth={900} />
      {adding && <ProjectFiles projects={editable} onSave={saveProject} onClose={() => setAdding(false)} />}
    </>
  );
}

function ProjectFiles({ projects, onSave, onClose }: { projects: Project[]; onSave: (p: Project) => Promise<boolean>; onClose: () => void }) {
  const [id, setId] = useState(projects[0].id);
  const p = projects.find((x) => x.id === id)!;
  return (
    <Modal onClose={onClose} title="Hồ sơ dự án" footer={<><span className="text-xs text-ink-soft">Thêm hoặc bỏ là lưu ngay</span><Button variant="primary" onClick={onClose}>Xong</Button></>}>
      <div className="space-y-3">
        {projects.length > 1 && (
          <Select value={id} onChange={(e) => setId(e.target.value)} aria-label="Dự án">
            {projects.map((x) => (
              <option key={x.id} value={x.id}>
                {x.code} · {x.name}
              </option>
            ))}
          </Select>
        )}
        <p className="text-xs text-ink-soft">Dành cho tệp chung của dự án như hợp đồng, bản vẽ, tiến độ. Tệp của một việc thì thêm ngay trong việc đó.</p>
        <FileBox links={p.links ?? []} editable onChange={(links) => onSave({ ...p, links })} />
      </div>
    </Modal>
  );
}

/* ---------------- Giờ làm ---------------- */

export function HoursBook({ project }: { project?: Project }) {
  const { scoped, tasks, me, userById, openTask, projectById, removeLog } = useApp();
  const range = useRange(project ? "all" : "month");
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const inRange = timeEntries(project ? tasks.filter((t) => t.projectId === project.id) : scoped).filter((e) => e.date >= range.from && e.date <= range.to);
  const rows = inRange.filter((e) => (!who || e.userId === who) && plain(`${e.task.title} ${e.note}`).includes(plain(q))).sort((a, b) => b.date.localeCompare(a.date));
  const total = rows.reduce((s, e) => s + e.hours, 0);
  const people = Array.from(new Set(rows.map((e) => e.userId)))
    .map((id) => ({ key: id, label: userById(id)?.name ?? "?", values: [rows.filter((e) => e.userId === id).reduce((s, e) => s + e.hours, 0)] }))
    .sort((a, b) => b.values[0] - a.values[0]);

  const cols: Col<TimeEntry>[] = [
    { key: "date", label: "Ngày", type: "date", get: (e) => e.date },
    { key: "who", label: "Người làm", width: 22, get: (e) => userById(e.userId)?.name ?? "", render: (e) => <Person id={e.userId} /> },
    ...(project ? [] : [{ key: "project", label: "Dự án", width: 28, get: (e: TimeEntry) => projectById(e.task.projectId)?.name ?? OFFICE_LABEL, render: (e: TimeEntry) => <span className="block max-w-48"><ProjectTag id={e.task.projectId} /></span> }]),
    { key: "task", label: "Công việc", width: 42, card: "main", get: (e) => e.task.title, render: (e) => <span className="line-clamp-2 sm:min-w-48">{e.task.title}</span> },
    { key: "hours", label: "Số giờ", type: "dec", card: "end", get: (e) => e.hours, total: formatHours },
    { key: "note", label: "Nội dung", width: 34, get: (e) => e.note, render: (e) => (
      <span className="flex sm:min-w-40 items-center justify-between gap-2">
        <span className="line-clamp-2">{e.note || "–"}</span>
        {e.userId === me!.id && (
          <span className="no-print" onClick={(ev) => ev.stopPropagation()}>
            <ConfirmButton size="sm" variant="ghost" label={<Trash2 size={14} />} aria-label="Xóa dòng giờ làm" confirmLabel="Xóa?" onConfirm={() => removeLog(e.task, e.id)} />
          </span>
        )}
      </span>
    ) },
  ];
  return (
    <>
      <Head
        project={project}
        title="Giờ làm"
        desc={`${formatHours(total)} giờ từ ${rows.length} lần ghi`}
        actions={
          <>
            <ExportButton filename="gio-lam" title="Sổ giờ làm" note={range.label} cols={cols} rows={rows} />
            <Button variant="primary" size="sm" className="h-9" onClick={() => setAdding(true)}>
              <Timer size={15} /> Ghi giờ
            </Button>
          </>
        }
      />
      <div className="filters mb-3 flex flex-wrap items-center gap-2">
        {range.control}
        {!project && <ProjectSelect />}
        <PersonSelect ids={inRange.map((e) => e.userId)} value={who} onChange={setWho} />
        <SearchBox value={q} onChange={setQ} placeholder="Tìm việc, nội dung…" />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <DataTable cols={cols} rows={rows} rowKey={(e) => e.id} onRow={(e) => openTask(e.task.id)} empty="Chưa có giờ làm nào trong khoảng này. Bấm Ghi giờ để thêm" minWidth={780} />
        {people.length > 0 && (
          <Card className="order-first 2xl:order-none">
            <CardTitle icon={Timer}>Giờ theo người</CardTitle>
            <div className="p-4">
              <Rows data={people.slice(0, 8)} series={[{ name: "Số giờ", color: "var(--chart-done)" }]} format={formatHours} />
            </div>
          </Card>
        )}
      </div>
      {adding && <TimeDialog projectId={project?.id} onClose={() => setAdding(false)} />}
    </>
  );
}

/* ---------------- Chi phí ---------------- */

export function CostsBook({ project }: { project?: Project }) {
  const { costs, me, projects, projectById, projectFilter, userById } = useApp();
  const range = useRange(project ? "all" : "year");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Cost | "new" | null>(null);
  const ps = (project ? [project] : projects.filter((p) => projectFilter === "all" || p.id === projectFilter)).filter((p) => can.costs(me!, p));
  const sample = useSampleText(ps);
  const mine = costs.filter((c) => ps.some((p) => p.id === c.projectId));
  const inRange = mine.filter((c) => c.date >= range.from && c.date <= range.to);
  const rows = inRange.filter((c) => (!cat || c.category === cat) && plain(`${c.title} ${c.category} ${userById(c.createdBy)?.name ?? ""}`).includes(plain(q))).sort((a, b) => b.date.localeCompare(a.date));
  const sum = (cs: Cost[]) => cs.reduce((s, c) => s + c.amount, 0);
  const byCat = COST_CATEGORIES.map((c) => ({ key: c, label: c, values: [sum(inRange.filter((x) => x.category === c))] })).filter((r) => r.values[0]).sort((a, b) => b.values[0] - a.values[0]);

  const cols: Col<Cost>[] = [
    { key: "date", label: "Ngày", type: "date", get: (c) => c.date },
    { key: "title", label: "Nội dung", width: 40, card: "main", get: (c) => c.title, render: (c) => <span className="line-clamp-2 sm:min-w-48 font-medium">{c.title}</span> },
    ...(project ? [] : [{ key: "project", label: "Dự án", width: 28, get: (c: Cost) => projectById(c.projectId)?.name ?? "", render: (c: Cost) => <span className="block max-w-48"><ProjectTag id={c.projectId} /></span> }]),
    { key: "cat", label: "Nhóm", width: 16, get: (c) => c.category, render: (c) => <span className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{c.category}</span> },
    { key: "amount", label: "Số tiền", type: "int", width: 18, card: "end", get: (c) => c.amount, render: (c) => <span className="whitespace-nowrap font-semibold">{formatMoney(c.amount)}</span>, total: formatMoney },
    { key: "receipts", label: "Chứng từ", type: "int", get: (c) => c.receipts.length, render: (c) => (c.receipts.length ? <span className="inline-flex items-center gap-1"><Paperclip size={13} /> {c.receipts.length}</span> : <span className="whitespace-nowrap text-xs font-medium text-red-600 dark:text-red-400">Thiếu</span>) },
    { key: "by", label: "Người nhập", width: 22, get: (c) => userById(c.createdBy)?.name ?? "", render: (c) => <Person id={c.createdBy} /> },
  ];
  return (
    <>
      <Head
        project={project}
        title="Chi phí"
        desc={`${formatMoney(sum(rows))} từ ${rows.length} khoản chi`}
        actions={
          <>
            <ExportButton filename="chi-phi" title="Sổ chi phí" note={[range.label, sample].filter(Boolean).join(". ")} cols={cols} rows={rows} />
            {ps.length > 0 && (
              <Button variant="primary" size="sm" className="h-9" onClick={() => setEditing("new")}>
                <Plus size={15} /> Thêm chi phí
              </Button>
            )}
          </>
        }
      />
      {!project && <SampleNote projects={ps} className="mb-4" />}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={Wallet}>Đã chi so với ngân sách</CardTitle>
          <div className="space-y-3 p-4">
            {ps.filter((p) => p.budget || mine.some((c) => c.projectId === p.id)).map((p) => {
              const spent = sum(mine.filter((c) => c.projectId === p.id));
              const pct = p.budget ? Math.round((spent / p.budget) * 100) : null;
              return (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="min-w-0 truncate text-sm font-medium">{p.name}</span>
                    <span className="num whitespace-nowrap text-ink-soft">
                      <b className="text-ink">{shortMoney(spent)}</b> {p.budget ? `/ ${shortMoney(p.budget)} · ${pct}%` : "chưa đặt ngân sách"}
                    </span>
                  </div>
                  {pct !== null && <ProgressBar value={pct} tone={pct > 100 ? "red" : "green"} />}
                </div>
              );
            })}
            {!ps.length && <p className="text-sm text-ink-soft">Bạn chưa phụ trách dự án nào có chi phí.</p>}
          </div>
        </Card>
        <Card>
          <CardTitle icon={Wallet}>Chi theo nhóm</CardTitle>
          <div className="p-4">
            <Rows data={byCat} series={[{ name: "Đã chi", color: "var(--chart-done)" }]} format={shortMoney} />
          </div>
        </Card>
      </div>
      <div className="filters mb-3 flex flex-wrap items-center gap-2">
        {range.control}
        {!project && <ProjectSelect office={false} />}
        <Select className="h-10 w-auto py-0 text-sm" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Nhóm chi phí">
          <option value="">Mọi nhóm</option>
          {COST_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <SearchBox value={q} onChange={setQ} placeholder="Tìm nội dung chi…" />
      </div>
      <DataTable cols={cols} rows={rows} rowKey={(c) => c.id} onRow={setEditing} empty="Chưa có khoản chi nào trong khoảng này" minWidth={900} />
      <IncomeSection projects={ps} project={project} from={range.from} to={range.to} />
      {editing && <CostDialog cost={editing === "new" ? undefined : editing} projectId={project?.id ?? (projectFilter !== "all" && ps[0]?.id === projectFilter ? projectFilter : undefined)} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Các đợt nghiệm thu, thanh toán với Chủ đầu tư: giá trị nghiệm thu, đã thu, còn phải thu */
function IncomeSection({ projects, project, from, to }: { projects: Project[]; project?: Project; from: string; to: string }) {
  const { incomes, projectById } = useApp();
  const sample = useSampleText(projects);
  const [editing, setEditing] = useState<Cost | "new" | null>(null);
  const rows = incomes.filter((c) => projects.some((p) => p.id === c.projectId) && c.date >= from && c.date <= to).sort((a, b) => b.date.localeCompare(a.date));
  const left = (c: Cost) => c.amount - (c.collected ?? 0);
  const cols: Col<Cost>[] = [
    { key: "title", label: "Đợt", width: 34, card: "main", get: (c) => c.title, render: (c) => <span className="font-medium">{c.title}</span> },
    ...(project ? [] : [{ key: "project", label: "Dự án", width: 28, get: (c: Cost) => projectById(c.projectId)?.name ?? "", render: (c: Cost) => <span className="block max-w-48"><ProjectTag id={c.projectId} /></span> }]),
    { key: "date", label: "Ngày nghiệm thu", type: "date", get: (c) => c.date },
    { key: "amount", label: "Giá trị nghiệm thu", type: "int", width: 20, card: "end", get: (c) => c.amount, render: (c) => <span className="whitespace-nowrap font-semibold">{formatMoney(c.amount)}</span>, total: formatMoney },
    { key: "collected", label: "Đã thu", type: "int", width: 20, get: (c) => c.collected ?? 0, render: (c) => <span className="whitespace-nowrap">{formatMoney(c.collected ?? 0)}</span>, total: formatMoney },
    { key: "at", label: "Ngày thu", type: "date", get: (c) => c.collectedAt ?? null },
    { key: "left", label: "Còn phải thu", type: "int", width: 20, get: left, render: (c) => <span className="whitespace-nowrap">{formatMoney(left(c))}</span>, total: formatMoney },
  ];
  return (
    <section className="mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Nghiệm thu, thanh toán với Chủ đầu tư</h2>
        <div className="flex flex-wrap gap-2">
          <ExportButton filename="nghiem-thu-thanh-toan" title="Nghiệm thu, thanh toán với Chủ đầu tư" note={sample} cols={cols} rows={rows} />
          {projects.length > 0 && (
            <Button variant="primary" size="sm" className="h-9" onClick={() => setEditing("new")}>
              <Plus size={15} /> Thêm đợt
            </Button>
          )}
        </div>
      </div>
      <DataTable cols={cols} rows={rows} rowKey={(c) => c.id} onRow={setEditing} empty="Chưa có đợt nghiệm thu, thanh toán nào trong khoảng này" minWidth={820} />
      {editing && <IncomeDialog income={editing === "new" ? undefined : editing} projectId={project?.id} onClose={() => setEditing(null)} />}
    </section>
  );
}

"use client";

import { ArrowRight, ClipboardList, Copy, Flag, Repeat, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/app-provider";
import { DataTable, type Col } from "@/components/data-table";
import { ProjectTag } from "@/components/filters";
import { Avatar, Button, Card, ConfirmButton, EmptyState, Modal, PageHeader, Segmented } from "@/components/ui";
import { FREQ_LABEL, WEEKDAY_SHORT } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatHours } from "@/lib/money";
import { BUILTIN_TEMPLATES } from "@/lib/project-templates";
import { can } from "@/lib/rbac";
import { newId, nextOccurrence } from "@/lib/tasks";
import { PROCESS_TEMPLATES } from "@/lib/templates";
import type { ProjectTemplate, Task } from "@/lib/types";

type Tab = "project" | "process" | "repeat";

export default function TemplatesPage() {
  const { templates, me, scoped, today, userById, openTask, newTask, deleteTemplate, saveTask, toast } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("project");
  const [view, setView] = useState<ProjectTemplate | null>(null);
  const canProject = can.manageProjects(me!);
  const use = (t: ProjectTemplate) => {
    sessionStorage.setItem("ttc-mau-du-an", t.id);
    router.push("/projects");
  };
  // Mỗi chuỗi định kỳ chỉ có một bản ghi chưa sinh kỳ kế tiếp, đó là kỳ đang chạy
  const repeating = scoped.filter((t) => t.recurrence && !t.recurrenceSpawned).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const freq = (t: Task) => FREQ_LABEL[t.recurrence!.freq] + (t.recurrence!.freq === "weekly" && t.recurrence!.weekdays?.length ? ` (${t.recurrence!.weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ")})` : "");
  const stop = async (t: Task) => {
    if (await saveTask({ ...t, recurrence: null })) toast("Đã ngừng lặp. Kỳ đang chạy vẫn giữ nguyên", "success");
  };

  const cols: Col<Task>[] = [
    { key: "t", label: "Công việc", get: (t) => t.title, render: (t) => <span className="font-medium">{t.title}</span> },
    { key: "p", label: "Dự án", get: (t) => t.projectId ?? "", render: (t) => <span className="block max-w-48"><ProjectTag id={t.projectId} /></span> },
    { key: "u", label: "Người làm", get: (t) => userById(t.assigneeId)?.name ?? "", render: (t) => <span className="flex items-center gap-2 whitespace-nowrap"><Avatar user={userById(t.assigneeId)} size={24} /> {userById(t.assigneeId)?.name ?? "Chưa giao"}</span> },
    { key: "f", label: "Lặp lại", get: freq, render: (t) => <span className="whitespace-nowrap">{freq(t)}</span> },
    { key: "d", label: "Kỳ này", type: "date", get: (t) => t.dueDate },
    { key: "n", label: "Kỳ kế tiếp", type: "date", get: (t) => nextOccurrence(t, today)?.dueDate ?? null },
    { key: "x", label: "", noSort: true, get: () => null, render: (t) => can.editTask(me!, t) ? <span onClick={(e) => e.stopPropagation()}><ConfirmButton size="sm" variant="ghost" label="Ngừng lặp" confirmLabel="Ngừng thật?" onConfirm={() => stop(t)} /></span> : null },
  ];

  return (
    <>
      <PageHeader title="Mẫu & lặp lại" desc="Dùng lại quy trình quen thuộc, không phải nhập từ đầu" />
      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "project", label: "Mẫu dự án", icon: Copy },
            { value: "process", label: "Quy trình công việc", icon: ClipboardList },
            { value: "repeat", label: `Việc lặp lại (${repeating.length})`, icon: Repeat },
          ]}
        />
      </div>

      {tab === "project" && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[...BUILTIN_TEMPLATES, ...templates].map((t) => (
              <Card key={t.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-safety-400/40 text-safety-600 dark:text-safety-400">
                    <Copy size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{t.name}</div>
                    <div className="text-xs text-ink-soft">{t.description}</div>
                  </div>
                  {t.createdBy && (canProject || t.createdBy === me!.id) && <ConfirmButton size="sm" variant="ghost" aria-label="Xóa mẫu" label={<Trash2 size={14} />} confirmLabel="Xóa?" onConfirm={() => deleteTemplate(t)} />}
                </div>
                <ul className="my-4 flex-1 space-y-1.5 text-sm">
                  {t.milestones.slice(0, 5).map((m) => (
                    <li key={m.name} className="flex items-center gap-2">
                      <Flag size={13} className="shrink-0 text-brand-text" /> <span className="flex-1 truncate">{m.name}</span> <span className="num text-xs text-ink-soft">ngày {m.day}</span>
                    </li>
                  ))}
                  {t.milestones.length > 5 && <li className="text-xs text-ink-soft">và {t.milestones.length - 5} mốc nữa</li>}
                </ul>
                <div className="num mb-3 text-xs text-ink-soft">
                  {t.tasks.length} việc · {Math.max(0, ...t.milestones.map((m) => m.day), ...t.tasks.map((x) => x.endDay))} ngày · {formatHours(t.tasks.reduce((s, x) => s + (x.hours ?? 0), 0))} giờ dự kiến
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="h-9 flex-1" onClick={() => setView(t)}>
                    Xem các việc
                  </Button>
                  {canProject && (
                    <Button size="sm" variant="primary" className="h-9 flex-1" onClick={() => use(t)}>
                      Tạo dự án <ArrowRight size={14} />
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-soft">Muốn có mẫu riêng: mở một dự án đã làm tốt rồi bấm Lưu thành mẫu.</p>
        </>
      )}

      {tab === "process" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {PROCESS_TEMPLATES.map((t) => (
            <Card key={t.id} className="flex flex-col p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-text dark:bg-brand-700/30">
                  <ClipboardList size={18} />
                </span>
                <div className="font-bold">{t.name}</div>
              </div>
              <ol className="my-4 flex-1 list-inside list-decimal space-y-1 text-sm marker:text-ink-soft">
                {t.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <p className="mb-3 text-xs text-ink-soft">Phải nộp: {t.evidence.join("; ")}</p>
              {can.createTask(me!) && (
                <Button
                  size="sm"
                  variant="primary"
                  className="h-9"
                  onClick={() => newTask({ title: t.name, checklist: t.steps.map((text) => ({ id: newId(), text, done: false })), description: `Hồ sơ phải nộp khi hoàn thành (${t.name}): ${t.evidence.join("; ")}.` })}
                >
                  Tạo việc theo quy trình này
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === "repeat" &&
        (repeating.length ? (
          <DataTable cols={cols} rows={repeating} rowKey={(t) => t.id} onRow={(t) => openTask(t.id)} empty="" minWidth={900} />
        ) : (
          <EmptyState text="Chưa có việc lặp lại. Tạo việc rồi chọn Lặp lại: hàng ngày, tuần, tháng hoặc quý" />
        ))}

      {view && (
        <Modal wide onClose={() => setView(null)} title={view.name} footer={<><span className="text-xs text-ink-soft">Số ngày tính từ ngày khởi công</span>{canProject && <Button variant="primary" onClick={() => use(view)}>Tạo dự án từ mẫu</Button>}</>}>
          <DataTable
            cols={[
              { key: "t", label: "Công việc", get: (r) => r.title },
              { key: "d", label: "Phòng ban", get: (r) => r.department },
              { key: "s", label: "Từ ngày", type: "int", get: (r) => r.startDay },
              { key: "e", label: "Đến ngày", type: "int", get: (r) => r.endDay },
              { key: "h", label: "Giờ", type: "dec", get: (r) => r.hours ?? null, total: formatHours },
            ]}
            rows={view.tasks}
            rowKey={(r) => `${r.title}-${r.startDay}`}
            pageSize={50}
            minWidth={560}
            empty="Mẫu chưa có việc"
          />
        </Modal>
      )}
    </>
  );
}

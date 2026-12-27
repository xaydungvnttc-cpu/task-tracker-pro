"use client";

import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useApp } from "./app-provider";
import { Button, ConfirmButton, Drawer, EmptyState, Field, Input, Select } from "./ui";
import { AVATAR_COLORS, PROJECT_STATUS_LABEL } from "@/lib/constants";
import { shortMoney } from "@/lib/money";
import { applyTemplate, BUILTIN_TEMPLATES } from "@/lib/project-templates";
import { can } from "@/lib/rbac";
import { newId } from "@/lib/tasks";
import type { Milestone, Project, ProjectStatus } from "@/lib/types";

export function blankProject(count: number): Project {
  return { id: newId(), code: "", name: "", client: "", directorId: null, siteManagerId: null, memberIds: [], startDate: null, endDate: null, status: "active", milestones: [], color: AVATAR_COLORS[count % AVATAR_COLORS.length] };
}

/** Thêm hoặc sửa dự án. Khi thêm có thể chọn mẫu để tạo sẵn mốc và việc theo ngày khởi công */
export function ProjectDrawer({ project, templateId = "", onClose, onSaved, onDeleted }: { project: Project; templateId?: string; onClose: () => void; onSaved?: (id: string) => void; onDeleted?: () => void }) {
  const { users, projects, me, today, templates, saveProject, saveTask, deleteProject, toast } = useApp();
  const [tplId, setTplId] = useState(templateId);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState<Project>(templateId && !project.startDate ? { ...project, startDate: today } : project);
  const isNew = !projects.some((p) => p.id === project.id);
  const canManage = can.manageProjects(me!);
  const readOnly = isNew ? !canManage : !can.editProject(me!, project);
  const tpl = isNew ? [...BUILTIN_TEMPLATES, ...templates].find((t) => t.id === tplId) : undefined;
  const set = (p: Partial<Project>) => setD({ ...d, ...p });
  const setMs = (id: string, p: Partial<Milestone>) => set({ milestones: d.milestones.map((m) => (m.id === id ? { ...m, ...p } : m)) });
  const valid = d.name.trim() && d.code.trim();

  const save = async () => {
    setBusy(true);
    let next: Project = {
      ...d,
      name: d.name.trim(),
      code: d.code.trim().toUpperCase().slice(0, 6),
      client: d.client.trim(),
      description: d.description?.trim() ?? "",
      milestones: d.milestones.filter((m) => m.name.trim() && m.plannedDate),
    };
    const made = tpl ? applyTemplate(tpl, next, d.startDate ?? today, me!.id) : null;
    if (made) next = made.project;
    if (await saveProject(next)) {
      let ok = 0;
      for (const t of made?.tasks ?? []) if (await saveTask(t, true)) ok++;
      if (made) toast(`Đã tạo dự án với ${next.milestones.length} mốc và ${ok} việc. Vào từng việc để giao người làm`, "success");
      onSaved?.(next.id);
      onClose();
    }
    setBusy(false);
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={isNew ? "Thêm dự án" : readOnly ? "Thông tin dự án" : "Sửa dự án"}
      footer={
        !readOnly && (
          <div className="flex items-center gap-2">
            {!isNew && canManage && <ConfirmButton variant="ghost" className="text-red-600" label={<><Trash2 size={16} /> Xóa</>} confirmLabel="Bấm lần nữa để xóa" onConfirm={() => deleteProject(project).then((ok) => ok && (onClose(), onDeleted?.()))} />}
            <div className="flex-1" />
            <Button onClick={onClose}>Hủy</Button>
            <Button variant="primary" disabled={!valid || busy} onClick={save}>
              {isNew ? "Thêm dự án" : "Lưu"}
            </Button>
          </div>
        )
      }
    >
      <fieldset disabled={readOnly} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
          <Field label="Tên dự án">
            <Input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Chung cư Sông Hồng Residence" />
          </Field>
          <Field label="Mã ngắn" hint="2-6 ký tự">
            <Input value={d.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="SH" maxLength={6} />
          </Field>
        </div>
        {isNew && (
          <Field label="Tạo từ mẫu" hint={tpl ? `Sẽ tạo ${tpl.milestones.length} mốc và ${tpl.tasks.length} việc, ngày tính từ ngày khởi công` : "Chọn mẫu thì khỏi nhập từng mốc, từng việc"}>
            <Select value={tplId} onChange={(e) => (setTplId(e.target.value), e.target.value && !d.startDate && set({ startDate: today }))}>
              <option value="">Không dùng mẫu</option>
              {[...BUILTIN_TEMPLATES, ...templates].map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Chủ đầu tư">
          <Input value={d.client} onChange={(e) => set({ client: e.target.value })} />
        </Field>
        <Field label="Mô tả ngắn">
          <Input value={d.description ?? ""} onChange={(e) => set({ description: e.target.value })} placeholder="Quy mô, phạm vi công việc" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Giám đốc dự án">
            <Select value={d.directorId ?? ""} disabled={!canManage} onChange={(e) => set({ directorId: e.target.value || null })}>
              <option value="">Chưa chọn</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chỉ huy trưởng">
            <Select value={d.siteManagerId ?? ""} disabled={!canManage} onChange={(e) => set({ siteManagerId: e.target.value || null })}>
              <option value="">Chưa chọn</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="space-y-1">
          <span className="text-xs font-medium text-ink-soft">Thành viên dự án: chỉ những người này, GĐDA, CHT và Ban TGĐ xem được việc của dự án</span>
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-2">
            {users
              .filter((u) => u.role !== "owner" && u.department !== "Ban Tổng Giám đốc")
              .map((u) => {
                const on = (d.memberIds ?? []).includes(u.id) || u.id === d.directorId || u.id === d.siteManagerId;
                return (
                  <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={u.id === d.directorId || u.id === d.siteManagerId}
                      onChange={(e) => set({ memberIds: e.target.checked ? [...(d.memberIds ?? []), u.id] : (d.memberIds ?? []).filter((x) => x !== u.id) })}
                    />
                    <span className="truncate">{u.name}</span>
                    <span className="truncate text-xs text-ink-soft">{u.title}</span>
                  </label>
                );
              })}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Ngày khởi công">
            <Input type="date" value={d.startDate ?? ""} onChange={(e) => set({ startDate: e.target.value || null })} />
          </Field>
          <Field label="Ngày bàn giao theo hợp đồng">
            <Input type="date" value={d.endDate ?? ""} onChange={(e) => set({ endDate: e.target.value || null })} />
          </Field>
          <Field label="Trạng thái">
            <Select value={d.status} onChange={(e) => set({ status: e.target.value as ProjectStatus })}>
              {(Object.keys(PROJECT_STATUS_LABEL) as ProjectStatus[]).map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Giá trị hợp đồng (đồng)" hint={d.contractValue ? shortMoney(d.contractValue) : "Dùng để tính lãi gộp, tỷ lệ nghiệm thu"}>
            <Input inputMode="numeric" className="num" value={d.contractValue ? d.contractValue.toLocaleString("vi-VN") : ""} onChange={(e) => set({ contractValue: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
          </Field>
          <Field label="Ngân sách chi phí (đồng)" hint={d.budget ? shortMoney(d.budget) : "Dùng để cảnh báo chi vượt"}>
            <Input inputMode="numeric" className="num" value={d.budget ? d.budget.toLocaleString("vi-VN") : ""} onChange={(e) => set({ budget: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
          </Field>
          <Field label="Màu nhận diện">
            <Input type="color" className="h-10 p-1" value={d.color} onChange={(e) => set({ color: e.target.value })} />
          </Field>
        </div>

        <div className={clsx(tpl && "hidden")}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Mốc tiến độ hợp đồng</span>
            {!readOnly && (
              <Button size="sm" variant="ghost" onClick={() => set({ milestones: [...d.milestones, { id: newId(), name: "", plannedDate: "", actualDate: null }] })}>
                <Plus size={14} /> Thêm mốc
              </Button>
            )}
          </div>
          <p className="mb-2 text-xs text-ink-soft">Ví dụ: Xong móng, Cất nóc, Bàn giao. Điền ngày thực tế khi mốc hoàn thành.</p>
          <div className="space-y-2">
            {d.milestones.length === 0 && <EmptyState text="Chưa có mốc nào" />}
            {d.milestones.map((m) => (
              <div key={m.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_140px_140px_auto]">
                <Input value={m.name} onChange={(e) => setMs(m.id, { name: e.target.value })} placeholder="Tên mốc" className="col-span-2 sm:col-span-1" />
                <label className="text-[11px] text-ink-soft">
                  Dự kiến
                  <Input type="date" value={m.plannedDate} onChange={(e) => setMs(m.id, { plannedDate: e.target.value })} />
                </label>
                <label className="text-[11px] text-ink-soft">
                  Thực tế
                  <Input type="date" value={m.actualDate ?? ""} onChange={(e) => setMs(m.id, { actualDate: e.target.value || null })} />
                </label>
                {!readOnly && (
                  <button className="self-end rounded p-2 text-ink-soft hover:text-red-600" onClick={() => set({ milestones: d.milestones.filter((x) => x.id !== m.id) })} aria-label="Xóa mốc">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </fieldset>
    </Drawer>
  );
}

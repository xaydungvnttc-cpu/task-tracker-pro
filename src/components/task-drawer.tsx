"use client";

import clsx from "clsx";
import { CalendarPlus, Check, Hourglass, MessageCircle, Plus, Repeat, RotateCcw, Send, Timer, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "./app-provider";
import { TimeDialog } from "./entry-dialogs";
import { FileBox } from "./files";
import { PROCESS_TEMPLATES } from "@/lib/templates";
import { googleCalendarUrl } from "@/lib/ics";
import { Avatar, Button, ConfirmButton, Drawer, Field, Input, ProgressBar, Segmented, Select, Textarea, Toggle } from "./ui";
import { DEPARTMENTS, OFFICE, OFFICE_LABEL, FREQ_LABEL, STATUS_LABEL, STATUS_ORDER, TIME_TYPE_LABEL, WEEKDAY_SHORT } from "@/lib/constants";
import { addDays, formatDate, formatDateTime, weekday } from "@/lib/dates";
import { can } from "@/lib/rbac";
import { isProjectMember } from "@/lib/projects";
import { formatHours } from "@/lib/money";
import { hoursOf, newId, nextOccurrence, progressOf, taskCode } from "@/lib/tasks";
import type { Comment, LinkItem, RecurrenceFreq, Task, TimeType } from "@/lib/types";

function blankTask(createdBy: string, department: string, today: string, preset?: Partial<Task>): Task {
  return {
    id: newId(),
    title: "",
    description: "",
    assigneeId: null,
    watcherIds: [],
    department,
    important: false,
    urgent: false,
    timeType: "single",
    startDate: null,
    dueDate: today,
    status: "todo",
    checklist: [],
    inputLinks: [],
    outputLinks: [],
    requireOutput: true,
    needApproval: true,
    estimateHours: null,
    recurrence: null,
    recurrenceSpawned: false,
    comments: [],
    completedAt: null,
    createdBy,
    createdAt: "",
    updatedAt: "",
    ...preset,
  };
}

export function TaskDrawer() {
  const { drawer, closeDrawer, tasks, projects, projectFilter, me, users, today, saveTask, deleteTask, addComment, userById, projectById, openReview, removeLog } = useApp();
  const stored = drawer?.taskId ? tasks.find((t) => t.id === drawer.taskId) : undefined;
  const [draft, setDraft] = useState<Task | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [logging, setLogging] = useState(false);

  // Mở ngăn kéo thì nạp bản nháp; dữ liệu thay đổi từ máy khác không ghi đè chỗ đang sửa
  useEffect(() => {
    if (!drawer || !me) return setDraft(null);
    if (drawer.isNew)
      setDraft(
        blankTask(me.id, me.department, today, {
          assigneeId: can.assignOthers(me) ? null : me.id,
          projectId: projectFilter === "all" || projectFilter === OFFICE ? null : projectFilter,
          ...drawer.preset,
        }),
      );
    else if (stored) setDraft(stored);
    setComment("");
    setLogging(false);
  }, [drawer?.taskId, drawer?.isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!drawer || !draft || !me) return null;

  const isNew = drawer.isNew;
  // Quyền theo dự án gốc của việc: GĐDA, CHT điều hành việc trong dự án mình
  const homeProject = projectById(isNew ? draft.projectId : stored?.projectId);
  const fullEdit = isNew ? can.createTask(me) : can.editTask(me, draft, homeProject);
  const progressEdit = isNew || can.updateProgress(me, draft, homeProject);
  const companyWide = can.assignOthers(me);
  const set = (p: Partial<Task>) => setDraft({ ...draft, ...p });

  const setTimeType = (tt: TimeType) => {
    if (tt === "none") set({ timeType: tt, startDate: null, dueDate: null });
    else if (tt === "single") set({ timeType: tt, startDate: null, dueDate: draft.dueDate ?? today });
    else set({ timeType: tt, startDate: draft.startDate ?? today, dueDate: draft.dueDate ?? addDays(today, 3) });
  };

  const setFreq = (f: RecurrenceFreq | "") => {
    if (!f) return set({ recurrence: null });
    set({ recurrence: { freq: f, weekdays: f === "weekly" ? [weekday(draft.dueDate ?? today)] : undefined } });
  };

  // Nhập liệu chuẩn: việc mới hoặc người có quyền sửa đầy đủ phải ghi đủ 4 thông tin, thiếu thì việc dễ trôi không ai nhắc
  const missing = fullEdit
    ? [
        !draft.title.trim() && "tên việc",
        !draft.assigneeId && "người thực hiện",
        draft.timeType !== "none" && !draft.dueDate && "hạn chót",
        isNew && draft.description.trim().length < 10 && "tiêu chí hoàn thành (ít nhất 10 ký tự)",
      ].filter(Boolean)
    : [];

  const save = async () => {
    if (!draft.title.trim() || missing.length) return;
    setSaving(true);
    const keep = (l: LinkItem[]) => l.filter((x) => x.url.trim());
    const ok = await saveTask({
      ...draft,
      // Trao đổi, giờ làm ghi thẳng khi bấm gửi, nên lấy bản mới nhất để không ghi đè
      comments: stored?.comments ?? draft.comments,
      title: draft.title.trim(),
      checklist: draft.checklist.filter((c) => c.text.trim()),
      inputLinks: keep(draft.inputLinks),
      outputLinks: keep(draft.outputLinks),
    });
    setSaving(false);
    if (ok) closeDrawer();
  };

  // Quản trị, Quản lý giao cho mọi người; GĐDA, CHT giao cho người trong dự án; người khác chỉ tự nhận
  const assignable = companyWide
    ? users
    : can.assignOthers(me, homeProject)
      ? users.filter((u) => u.id === me.id || (homeProject && isProjectMember(homeProject, u)))
      : users.filter((u) => u.id === me.id);
  const pct = progressOf(draft);
  const next = draft.recurrence ? nextOccurrence(draft, today) : null;
  const approver = !isNew && can.approve(me, stored ?? draft, homeProject);
  const reviewing = stored?.status === "review";
  const hours = stored ? hoursOf(stored) : 0;
  // Người làm chọn Hoàn thành ở việc cần duyệt thì việc sẽ sang Chờ duyệt
  const willSubmit = !isNew && draft.status === "done" && stored?.status !== "done" && !!draft.needApproval && !approver;
  const mentionable = users.filter((u) => u.id !== me.id && !u.pending);
  const sendComment = () => stored && comment.trim() && (addComment(stored, comment), setComment(""));
  const outputMissing = draft.outputLinks.length === 0;

  return (
    <Drawer
      open
      onClose={closeDrawer}
      title={isNew ? "Tạo việc mới" : fullEdit ? "Chi tiết công việc" : "Cập nhật tiến độ"}
      footer={
        <div className="flex items-center gap-2">
          {!isNew && can.deleteTask(me) && (
            <ConfirmButton variant="ghost" className="text-red-600" label={<><Trash2 size={16} /> <span className="hidden sm:inline">Xóa</span></>} confirmLabel="Bấm lần nữa để xóa" onConfirm={() => deleteTask(draft)} />
          )}
          <div className="flex-1 text-right text-xs text-amber-700 dark:text-amber-400">{missing.length > 0 && `Còn thiếu: ${missing.join(", ")}`}</div>
          <Button onClick={closeDrawer}>Hủy</Button>
          <Button variant="primary" disabled={saving || missing.length > 0 || !draft.title.trim() || !progressEdit} onClick={save}>
            {isNew ? "Tạo việc" : willSubmit ? "Gửi duyệt" : "Lưu thay đổi"}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <input
          className="w-full bg-transparent text-lg font-semibold text-ink outline-none placeholder:text-ink-soft disabled:opacity-80"
          placeholder="Tên việc: động từ + việc + vị trí, ví dụ: Nghiệm thu cốt thép sàn tầng 5 khối A"
          value={draft.title}
          disabled={!fullEdit}
          onChange={(e) => set({ title: e.target.value })}
          autoFocus={isNew}
        />

        {reviewing && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            <Hourglass size={18} className="shrink-0" />
            <span className="min-w-40 flex-1">
              <b>Việc đã làm xong, đang chờ duyệt.</b> {approver ? "Xem kết quả bên dưới rồi duyệt hoặc trả lại." : "Người giao việc sẽ duyệt hoặc trả lại kèm góp ý."}
            </span>
            {approver && (
              <Button size="sm" variant="primary" onClick={() => (closeDrawer(), openReview([draft.id]))}>
                <Check size={14} /> Duyệt hoặc trả lại
              </Button>
            )}
          </div>
        )}
        {draft.directive && (
          <div className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-medium text-violet-800 dark:bg-violet-950/40 dark:text-violet-300">
            Chỉ đạo của Ban Tổng Giám đốc: người nhận báo kết quả bằng bình luận hoặc link bàn giao.
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Dự án">
            <Select value={draft.projectId ?? ""} disabled={!fullEdit || (!isNew && !companyWide)} onChange={(e) => set({ projectId: e.target.value || null })}>
              <option value="">{OFFICE_LABEL}</option>
              {projects
                .filter((p) => p.status !== "done" || p.id === draft.projectId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Loại việc">
            <div className="flex h-10 items-center">
              <Toggle checked={!!draft.directive} disabled={!fullEdit || !can.viewReports(me)} onChange={(v) => set({ directive: v })} label="Chỉ đạo của Ban TGĐ" />
            </div>
          </Field>
          <Field label="Trạng thái">
            <Select value={draft.status} disabled={!progressEdit} onChange={(e) => set({ status: e.target.value as Task["status"] })}>
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Người thực hiện *" hint="Phòng ban tự điền theo người được giao">
            <Select
              value={draft.assigneeId ?? ""}
              disabled={!fullEdit}
              onChange={(e) => {
                const u = users.find((x) => x.id === e.target.value);
                set({ assigneeId: u?.id ?? null, ...(u ? { department: u.department } : {}) });
              }}
            >
              <option value="">Chọn người thực hiện</option>
              {assignable.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.department}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Phòng ban / Mảng việc">
            <Select value={draft.department} disabled={!fullEdit} onChange={(e) => set({ department: e.target.value })}>
              {Array.from(new Set([...DEPARTMENTS, draft.department])).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="Mức độ">
            <div className="flex h-10 items-center gap-4">
              <Toggle checked={draft.important} disabled={!fullEdit} onChange={(v) => set({ important: v })} label="Quan trọng" />
              <Toggle checked={draft.urgent} disabled={!fullEdit} onChange={(v) => set({ urgent: v })} label="Khẩn cấp" />
            </div>
          </Field>
          <Field label="Duyệt kết quả" hint="Bật thì người giao việc duyệt xong mới tính hoàn thành">
            <div className="flex h-10 items-center">
              <Toggle checked={!!draft.needApproval} disabled={!fullEdit || (!isNew && !approver)} onChange={(v) => set({ needApproval: v })} label="Xong phải có người duyệt" />
            </div>
          </Field>
          <Field label="Giờ dự kiến" hint="Để trống nếu không cần theo dõi giờ">
            <Input
              inputMode="decimal"
              disabled={!fullEdit}
              defaultValue={draft.estimateHours ?? ""}
              key={draft.id}
              onChange={(e) => set({ estimateHours: Number(e.target.value.replace(",", ".")) || null })}
              placeholder="Ví dụ 16"
            />
          </Field>
        </div>

        {/* Chỉ hiện người đã chọn + ô chọn thêm, để danh sách gọn khi công ty có hàng trăm người */}
        {/* Dùng div thay Field (thẻ label) để bấm vào tên không vô tình kích nút bỏ người */}
        <div className="space-y-1">
          <span className="text-xs font-medium text-ink-soft">Người theo dõi</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {draft.watcherIds.map((id) => {
              const u = users.find((x) => x.id === id);
              if (!u) return null;
              return (
                <span key={id} className="flex items-center gap-1.5 rounded-full border border-brand-500 bg-brand-50 py-0.5 pl-0.5 pr-1 text-xs text-brand-700 dark:bg-brand-700/20 dark:text-brand-100">
                  <Avatar user={u} size={20} /> {u.name}
                  {fullEdit && (
                    <button type="button" className="rounded-full p-0.5 hover:bg-brand-100 dark:hover:bg-white/10" onClick={() => set({ watcherIds: draft.watcherIds.filter((x) => x !== id) })} aria-label={`Bỏ ${u.name}`}>
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
            {fullEdit && (
              <Select
                className="h-8 w-auto py-0 text-xs"
                value=""
                onChange={(e) => e.target.value && set({ watcherIds: [...draft.watcherIds, e.target.value] })}
                aria-label="Thêm người theo dõi"
              >
                <option value="">+ Thêm người theo dõi…</option>
                {users
                  .filter((u) => !draft.watcherIds.includes(u.id) && u.id !== draft.assigneeId && !u.pending)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.title ? ` · ${u.title}` : ""} · {u.department}
                    </option>
                  ))}
              </Select>
            )}
            {!fullEdit && draft.watcherIds.length === 0 && <span className="text-xs text-ink-soft">Chưa có</span>}
          </div>
          <p className="text-xs text-ink-soft">Nhận chuông khi việc đổi trạng thái hoặc có bình luận.</p>
        </div>

        <div className="space-y-3 rounded-xl border border-line p-3">
          <Field label="Loại thời gian">
            <div className={clsx(!fullEdit && "pointer-events-none opacity-60")}>
              <Segmented value={draft.timeType} onChange={setTimeType} options={(Object.keys(TIME_TYPE_LABEL) as TimeType[]).map((v) => ({ value: v, label: TIME_TYPE_LABEL[v] }))} />
            </div>
          </Field>
          {draft.timeType !== "none" && (
            <div className="grid grid-cols-2 gap-3">
              {draft.timeType === "multi" && (
                <Field label="Ngày bắt đầu">
                  <Input type="date" disabled={!fullEdit} value={draft.startDate ?? ""} onChange={(e) => set({ startDate: e.target.value || null })} />
                </Field>
              )}
              <Field label="Hạn chót *">
                <Input type="date" disabled={!fullEdit} value={draft.dueDate ?? ""} min={draft.startDate ?? undefined} onChange={(e) => set({ dueDate: e.target.value || null })} />
              </Field>
              {draft.timeType === "single" && (
                <Field label="Giờ hẹn" hint="Zalo nhắc trước 1 giờ">
                  <Input type="time" disabled={!fullEdit} value={draft.dueTime ?? ""} onChange={(e) => set({ dueTime: e.target.value || null, timeReminded: null })} />
                </Field>
              )}
            </div>
          )}
          {!isNew && draft.dueDate && (
            <a href={googleCalendarUrl(draft)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-text hover:underline">
              <CalendarPlus size={14} /> Thêm vào Google Calendar
            </a>
          )}
          <Field label="Lặp lại (việc định kỳ)">
            <Select value={draft.recurrence?.freq ?? ""} disabled={!fullEdit || draft.timeType === "none"} onChange={(e) => setFreq(e.target.value as RecurrenceFreq | "")}>
              <option value="">Không lặp</option>
              {(Object.keys(FREQ_LABEL) as RecurrenceFreq[]).map((f) => (
                <option key={f} value={f}>
                  {FREQ_LABEL[f]}
                </option>
              ))}
            </Select>
          </Field>
          {draft.recurrence?.freq === "weekly" && (
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const days = draft.recurrence!.weekdays ?? [];
                const on = days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={!fullEdit}
                    onClick={() => set({ recurrence: { freq: "weekly", weekdays: on ? days.filter((x) => x !== d) : [...days, d] } })}
                    className={clsx("h-8 w-10 rounded-lg border text-xs font-medium", on ? "border-brand-600 bg-brand-600 text-white" : "border-line text-ink-soft")}
                  >
                    {WEEKDAY_SHORT[d]}
                  </button>
                );
              })}
            </div>
          )}
          {next && (
            <p className="flex items-center gap-1.5 text-xs text-ink-soft">
              <Repeat size={13} /> Kỳ kế tiếp đến hạn {next.dueDate.split("-").reverse().join("/")}, tự sinh khi việc này hoàn thành hoặc khi tới kỳ.
            </p>
          )}
        </div>

        <Field label={isNew ? "Tiêu chí hoàn thành *" : "Mô tả, tiêu chí hoàn thành"} hint="Thế nào là xong và cần nộp gì. Khi bấm Hoàn thành phải có bằng chứng: ảnh, tệp hoặc link.">
          <Textarea
            rows={3}
            disabled={!fullEdit}
            value={draft.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Ví dụ: Thép đúng chủng loại, khoảng cách theo bản vẽ KC-05; có biên bản nghiệm thu ký TVGS và ảnh hiện trường."
          />
        </Field>

        {/* Checklist */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-soft">Các bước cần làm</span>
            <span className="text-xs font-semibold text-ink">{pct}%</span>
          </div>
          <ProgressBar value={pct} tone={pct === 100 ? "green" : "brand"} />
          {draft.checklist.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={c.done}
                disabled={!progressEdit}
                onChange={() => set({ checklist: draft.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) })}
              />
              <Input
                className={clsx("h-8 py-1", c.done && "text-ink-soft line-through")}
                value={c.text}
                disabled={!fullEdit}
                onChange={(e) => set({ checklist: draft.checklist.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)) })}
              />
              {fullEdit && (
                <button className="p-1 text-ink-soft hover:text-red-600" onClick={() => set({ checklist: draft.checklist.filter((x) => x.id !== c.id) })} aria-label="Xóa bước">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
          {fullEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => set({ checklist: [...draft.checklist, { id: newId(), text: "", done: false }] })}>
                <Plus size={14} /> Thêm bước
              </Button>
              {/* Quy trình mẫu TTC: chèn các bước chuẩn và ghi hồ sơ phải nộp vào mô tả */}
              <Select
                className="h-8 w-auto py-0 text-xs"
                value=""
                aria-label="Chèn quy trình mẫu TTC"
                onChange={(e) => {
                  const tpl = PROCESS_TEMPLATES.find((x) => x.id === e.target.value);
                  if (!tpl) return;
                  const need = `Hồ sơ phải nộp khi hoàn thành (${tpl.name}): ${tpl.evidence.join("; ")}.`;
                  set({
                    checklist: [...draft.checklist.filter((c) => c.text.trim()), ...tpl.steps.map((text) => ({ id: newId(), text, done: false }))],
                    description: draft.description.includes(need) ? draft.description : [draft.description.trim(), need].filter(Boolean).join("\n\n"),
                  });
                }}
              >
                <option value="">Chèn quy trình mẫu TTC…</option>
                {PROCESS_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-ink-soft">Tài liệu đầu vào</span>
          <FileBox links={draft.inputLinks} editable={fullEdit} onChange={(l) => set({ inputLinks: l })} />
        </div>
        <div className={clsx("space-y-2 rounded-xl", outputMissing && draft.status === "done" && "ring-2 ring-amber-400 ring-offset-2 ring-offset-surface")}>
          <span className="text-xs font-medium text-ink-soft">Kết quả bàn giao</span>
          <FileBox links={draft.outputLinks} editable={progressEdit} onChange={(l) => set({ outputLinks: l })} />
        </div>
        {outputMissing && draft.status !== "done" && <p className="-mt-2 text-xs text-amber-700 dark:text-amber-400">Muốn bấm Hoàn thành phải có ít nhất 1 tệp hoặc link kết quả: biên bản, ảnh hiện trường, file hồ sơ…</p>}
        {!isNew && draft.status !== "done" && (
          <p className="-mt-2 text-xs text-ink-soft">
            Chụp ảnh hiện trường gửi bot Zalo kèm chú thích <b className="font-mono text-ink">#{taskCode(draft.id)}</b> để ảnh tự thành link kết quả của việc này.
          </p>
        )}

        {!isNew && stored && (
          <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm">
            <Timer size={18} className="text-brand-text" />
            <span className="flex-1">
              Đã ghi <b className="num">{formatHours(hours)} giờ</b>
              {draft.estimateHours ? <span className="text-ink-soft"> / {formatHours(draft.estimateHours)} giờ dự kiến</span> : null}
            </span>
            {can.updateProgress(me, stored, homeProject) && (
              <Button size="sm" onClick={() => setLogging(true)}>
                Ghi giờ
              </Button>
            )}
          </div>
        )}

        {/* Trao đổi và nhật ký: bình luận, giờ làm, nộp duyệt, duyệt, trả lại nằm chung một dòng thời gian */}
        {!isNew && (
          <div className="space-y-3 border-t border-line pt-4">
            <span className="text-xs font-medium text-ink-soft">Trao đổi và nhật ký</span>
            {(stored?.comments ?? []).map((c) => {
              const u = userById(c.userId);
              if (c.kind) return <LogLine key={c.id} c={c} name={u?.name ?? "?"} onRemove={c.kind === "time" && c.userId === me.id && stored ? () => removeLog(stored, c.id) : undefined} />;
              return (
                <div key={c.id} className="flex gap-2">
                  <Avatar user={u} size={26} />
                  <div className="min-w-0 flex-1 rounded-xl bg-muted px-3 py-2">
                    <div className="text-xs">
                      <b>{u?.name ?? "?"}</b> <span className="text-ink-soft">{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{c.text}</p>
                  </div>
                </div>
              );
            })}
            <div className="flex gap-2">
              <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Viết trao đổi…" onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && sendComment()} />
              <Button variant="primary" disabled={!comment.trim() || !stored} onClick={sendComment} aria-label="Gửi">
                <Send size={16} />
              </Button>
            </div>
            <Select className="h-8 w-auto py-0 text-xs" value="" onChange={(e) => e.target.value && setComment((c) => `${c}${c && !c.endsWith(" ") ? " " : ""}@${e.target.value} `)} aria-label="Nhắc tên">
              <option value="">@ Nhắc tên một người…</option>
              {mentionable.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name} · {u.department}
                </option>
              ))}
            </Select>
          </div>
        )}
        {logging && stored && <TimeDialog task={stored} onClose={() => setLogging(false)} />}
      </div>
    </Drawer>
  );
}

const LOG: Record<NonNullable<Comment["kind"]>, [typeof Timer, string]> = {
  time: [Timer, "ghi giờ làm"],
  submit: [Hourglass, "nộp duyệt"],
  approve: [Check, "đã duyệt"],
  return: [RotateCcw, "trả lại"],
};

function LogLine({ c, name, onRemove }: { c: Comment; name: string; onRemove?: () => void }) {
  const [Icon, verb] = c.kind ? LOG[c.kind] : [MessageCircle, ""];
  return (
    <div className="flex items-start gap-2 text-xs text-ink-soft">
      <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon size={13} />
      </span>
      <span className="min-w-0 flex-1 pt-1">
        <b className="text-ink">{name}</b> {verb}
        {c.kind === "time" ? ` ${formatHours(c.hours ?? 0)} giờ ngày ${formatDate(c.date ?? c.createdAt)}` : ` ${formatDateTime(c.createdAt)}`}
        {c.text && (c.kind === "time" || c.kind === "return") && <span className="text-ink">: {c.text}</span>}
      </span>
      {onRemove && <ConfirmButton size="sm" variant="ghost" label="Xóa" confirmLabel="Xóa thật?" onConfirm={onRemove} />}
    </div>
  );
}

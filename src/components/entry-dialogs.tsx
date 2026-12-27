"use client";

import { useState } from "react";
import { useApp } from "./app-provider";
import { FileBox } from "./files";
import { Button, ConfirmButton, Field, Input, Modal, Select } from "./ui";
import { COST_CATEGORIES } from "@/lib/constants";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/rbac";
import { isOpen, newId } from "@/lib/tasks";
import type { Cost, Task } from "@/lib/types";

/** Ghi giờ làm cho một việc. Mở từ trong việc thì khỏi chọn lại việc */
export function TimeDialog({ task, projectId, onClose }: { task?: Task; projectId?: string; onClose: () => void }) {
  const { tasks, me, today, logTime, toast } = useApp();
  const mine = tasks
    .filter((t) => (projectId ? t.projectId === projectId : true) && t.assigneeId === me!.id && isOpen(t))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const others = tasks.filter((t) => isOpen(t) && t.assigneeId !== me!.id && (projectId ? t.projectId === projectId : t.watcherIds.includes(me!.id)));
  const [id, setId] = useState(task?.id ?? mine[0]?.id ?? "");
  const [hours, setHours] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const n = Number(hours.replace(",", "."));
  const t = tasks.find((x) => x.id === id);
  const ok = !!t && n > 0 && n <= 24 && !!date && date <= today;
  const save = async () => {
    setBusy(true);
    if (await logTime(t!, n, date, note)) {
      toast("Đã ghi giờ làm", "success");
      onClose();
    }
    setBusy(false);
  };
  return (
    <Modal
      onClose={onClose}
      title="Ghi giờ làm"
      footer={
        <>
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" disabled={!ok || busy} onClick={save}>
            Ghi giờ
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {task ? (
          <div className="rounded-xl bg-muted px-3 py-2 text-sm font-medium">{task.title}</div>
        ) : (
          <Field label="Công việc">
            <Select value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">Chọn việc</option>
              {mine.length > 0 && <optgroup label="Việc của tôi">{mine.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>}
              {others.length > 0 && <optgroup label={projectId ? "Việc khác trong dự án" : "Việc tôi phối hợp"}>{others.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>}
            </Select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số giờ" hint="Ví dụ 2,5 là hai tiếng rưỡi">
            <Input inputMode="decimal" autoFocus value={hours} onChange={(e) => setHours(e.target.value)} placeholder="2,5" />
          </Field>
          <Field label="Ngày làm">
            <Input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Nội dung">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: Kiểm tra cốt thép cùng TVGS" />
        </Field>
      </div>
    </Modal>
  );
}

export function CostDialog({ cost, projectId, onClose }: { cost?: Cost; projectId?: string; onClose: () => void }) {
  const { projects, me, today, saveCost, deleteCost, toast } = useApp();
  const allowed = projects.filter((p) => can.costs(me!, p) && (p.status !== "done" || p.id === cost?.projectId));
  const [d, setD] = useState<Cost>(cost ?? { id: newId(), projectId: projectId ?? allowed[0]?.id ?? "", date: today, title: "", category: COST_CATEGORIES[0], amount: 0, receipts: [], createdBy: me!.id, createdAt: new Date().toISOString() });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Cost>) => setD((x) => ({ ...x, ...p }));
  const ok = !!d.projectId && !!d.title.trim() && d.amount > 0 && !!d.date;
  const save = async () => {
    setBusy(true);
    if (await saveCost({ ...d, title: d.title.trim() })) {
      toast("Đã lưu chi phí", "success");
      onClose();
    }
    setBusy(false);
  };
  return (
    <Modal
      onClose={onClose}
      title={cost ? "Sửa chi phí" : "Thêm chi phí"}
      footer={
        <>
          {cost ? <ConfirmButton variant="ghost" className="text-red-600" label="Xóa" confirmLabel="Bấm lần nữa để xóa" onConfirm={() => deleteCost(cost).then(onClose)} /> : <Button onClick={onClose}>Hủy</Button>}
          <Button variant="primary" disabled={!ok || busy} onClick={save}>
            Lưu chi phí
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Nội dung chi">
          <Input autoFocus value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ví dụ: Thép D16 đợt 3, 25 tấn" />
        </Field>
        <Field label="Dự án">
          <Select value={d.projectId} onChange={(e) => set({ projectId: e.target.value })}>
            {allowed.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số tiền (đồng)" hint={d.amount > 0 ? formatMoney(d.amount) : undefined}>
            <Input inputMode="numeric" className="num" value={d.amount ? d.amount.toLocaleString("vi-VN") : ""} onChange={(e) => set({ amount: Number(e.target.value.replace(/\D/g, "")) })} placeholder="0" />
          </Field>
          <Field label="Ngày chi">
            <Input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        </div>
        <Field label="Nhóm chi phí">
          <Select value={d.category} onChange={(e) => set({ category: e.target.value })}>
            {COST_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <div className="space-y-1">
          <span className="text-xs font-medium text-ink-soft">Chứng từ (hóa đơn, phiếu chi)</span>
          <FileBox links={d.receipts} editable onChange={(receipts) => set({ receipts })} />
        </div>
      </div>
    </Modal>
  );
}

/** Một đợt nghiệm thu, thanh toán với Chủ đầu tư. Tiền về nhiều lần thì cộng dồn vào ô Đã thu */
export function IncomeDialog({ income, projectId, onClose }: { income?: Cost; projectId?: string; onClose: () => void }) {
  const { projects, me, today, saveCost, deleteCost, toast } = useApp();
  const allowed = projects.filter((p) => can.costs(me!, p));
  const [d, setD] = useState<Cost>(income ?? { id: newId(), flow: "in", projectId: projectId ?? allowed[0]?.id ?? "", date: today, title: "", category: "Nghiệm thu", amount: 0, collected: 0, collectedAt: null, receipts: [], createdBy: me!.id, createdAt: new Date().toISOString() });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Cost>) => setD((x) => ({ ...x, ...p }));
  const got = d.collected ?? 0;
  const ok = !!d.projectId && !!d.title.trim() && d.amount > 0 && !!d.date && got <= d.amount && (!got || !!d.collectedAt);
  const money = (s: string) => Number(s.replace(/\D/g, ""));
  const save = async () => {
    setBusy(true);
    if (await saveCost({ ...d, title: d.title.trim(), collectedAt: got ? d.collectedAt : null })) {
      toast("Đã lưu đợt nghiệm thu, thanh toán", "success");
      onClose();
    }
    setBusy(false);
  };
  return (
    <Modal
      onClose={onClose}
      title={income ? "Sửa đợt nghiệm thu, thanh toán" : "Thêm đợt nghiệm thu, thanh toán"}
      footer={
        <>
          {income ? <ConfirmButton variant="ghost" className="text-red-600" label="Xóa" confirmLabel="Bấm lần nữa để xóa" onConfirm={() => deleteCost(income).then(onClose)} /> : <Button onClick={onClose}>Hủy</Button>}
          <Button variant="primary" disabled={!ok || busy} onClick={save}>
            Lưu
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Tên đợt">
          <Input autoFocus value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ví dụ: Đợt 3, phần móng khối A" />
        </Field>
        {!projectId && (
          <Field label="Dự án">
            <Select value={d.projectId} onChange={(e) => set({ projectId: e.target.value })}>
              {allowed.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Giá trị nghiệm thu (đồng)" hint={d.amount > 0 ? formatMoney(d.amount) : undefined}>
            <Input inputMode="numeric" className="num" value={d.amount ? d.amount.toLocaleString("vi-VN") : ""} onChange={(e) => set({ amount: money(e.target.value) })} placeholder="0" />
          </Field>
          <Field label="Ngày nghiệm thu">
            <Input type="date" max={today} value={d.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Đã thu (đồng)" hint={got > d.amount ? "Đang lớn hơn giá trị nghiệm thu" : "Để trống nếu tiền chưa về"}>
            <Input inputMode="numeric" className="num" value={got ? got.toLocaleString("vi-VN") : ""} onChange={(e) => set({ collected: money(e.target.value) })} placeholder="0" />
          </Field>
          <Field label="Ngày thu gần nhất">
            <Input type="date" max={today} value={d.collectedAt ?? ""} onChange={(e) => set({ collectedAt: e.target.value || null })} />
          </Field>
        </div>
        <div className="space-y-1">
          <span className="text-xs font-medium text-ink-soft">Hồ sơ thanh toán, chứng từ</span>
          <FileBox links={d.receipts} editable onChange={(receipts) => set({ receipts })} />
        </div>
      </div>
    </Modal>
  );
}

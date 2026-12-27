"use client";

import { Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "./app-provider";
import { FileIcon, FileLink } from "./files";
import { Avatar, Button, DueBadge, Modal, Textarea } from "./ui";
import { formatDateTime } from "@/lib/dates";
import { submittedAt } from "@/lib/tasks";

/** Duyệt lần lượt: xem kết quả, bấm Duyệt hoặc Trả lại kèm góp ý, xong tự sang việc kế tiếp */
export function ReviewDialog() {
  const { reviewIds, openReview, tasks, today, userById, projectById, approveTask, returnTask, openTask } = useApp();
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const left = (reviewIds ?? []).map((id) => tasks.find((t) => t.id === id)).filter((t) => t?.status === "review");
  const t = left[0];
  useEffect(() => setReason(null), [t?.id]);
  // Duyệt hết thì tự đóng
  useEffect(() => {
    if (reviewIds && !t) openReview(null);
  }, [reviewIds, t, openReview]);
  if (!reviewIds || !t) return null;

  const project = projectById(t.projectId);
  const doneSteps = t.checklist.filter((c) => c.done).length;
  const sent = submittedAt(t);
  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };

  return (
    <Modal
      onClose={() => openReview(null)}
      title={
        <>
          Duyệt công việc <span className="block text-xs font-normal text-ink-soft">Còn {left.length} việc</span>
        </>
      }
      footer={
        reason === null ? (
          <>
            <Button disabled={busy} onClick={() => setReason("")}>
              <RotateCcw size={15} /> Trả lại
            </Button>
            <Button variant="primary" disabled={busy} onClick={() => run(() => approveTask(t))}>
              <Check size={16} /> Duyệt
            </Button>
          </>
        ) : (
          <>
            <Button disabled={busy} onClick={() => setReason(null)}>
              Quay lại
            </Button>
            <Button variant="danger" disabled={busy || reason.trim().length < 5} onClick={() => run(() => returnTask(t, reason))}>
              Gửi trả lại
            </Button>
          </>
        )
      }
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="size-2 rounded-full" style={{ background: project?.color ?? "var(--chart-idle)" }} /> {project?.name ?? "Khối văn phòng"}
        </div>
        <div className="text-lg font-bold leading-snug">{t.title}</div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Avatar user={userById(t.assigneeId)} size={26} /> {userById(t.assigneeId)?.name ?? "Chưa gán"}
          <DueBadge task={t} today={today} />
          {t.checklist.length > 0 && (
            <span className="text-xs text-ink-soft">
              {doneSteps}/{t.checklist.length} bước
            </span>
          )}
        </div>
        {sent && <p className="text-xs text-ink-soft">Nộp duyệt lúc {formatDateTime(sent)}. Đúng hạn hay trễ tính theo lúc nộp.</p>}
        {t.description && (
          <div className="rounded-xl bg-muted p-3 text-sm">
            <div className="text-xs font-semibold text-ink-soft">Tiêu chí hoàn thành</div>
            <p className="mt-0.5 whitespace-pre-wrap">{t.description}</p>
          </div>
        )}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-ink-soft">Kết quả đã nộp</div>
          {t.outputLinks.map((l, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <FileIcon link={l} /> <FileLink link={l} className="min-w-0 truncate font-medium text-brand-text hover:underline" />
            </div>
          ))}
        </div>
        {reason !== null && <Textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cần sửa gì? Ví dụ: Biên bản thiếu chữ ký TVGS, bổ sung rồi nộp lại" />}
        <button className="text-sm font-semibold text-brand-text hover:underline" onClick={() => (openReview(null), openTask(t.id))}>
          Xem chi tiết công việc
        </button>
      </div>
    </Modal>
  );
}

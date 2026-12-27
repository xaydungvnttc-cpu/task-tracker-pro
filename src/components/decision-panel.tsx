"use client";

import clsx from "clsx";
import { AlertTriangle, BellRing, Check, Flag, Gavel, Hourglass, Wallet, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "./app-provider";
import { Button, Card, CardTitle } from "./ui";
import { addDays, diffDays, formatDate } from "@/lib/dates";
import { milestoneDelay, type ProjectHealth } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { isOverdue, submittedAt } from "@/lib/tasks";
import type { Task } from "@/lib/types";

const REMIND = "Nhắc tiến độ:";
const STYLE = {
  late: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  review: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

interface Item {
  key: string;
  icon: LucideIcon;
  tone: keyof typeof STYLE;
  title: string;
  note: string;
  onOpen: () => void;
  action?: { label: string; done?: string; run: () => unknown };
}

/**
 * Việc cần người điều hành ra quyết định, xử lý được ngay tại chỗ.
 * Ví dụ: mốc "Cất nóc" chậm 5 ngày thì bấm "Yêu cầu bù" là có ngay một chỉ đạo giao Giám đốc dự án, hạn 2 ngày.
 */
export function DecisionPanel({ health }: { health: ProjectHealth[] }) {
  const { me, tasks, scoped, today, reviewQueue, userById, projectById, openReview, openTask, newTask, addComment, toast } = useApp();
  const router = useRouter();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const code = (t: Task) => projectById(t.projectId)?.code ?? "Văn phòng";

  const milestones: Item[] = health.flatMap((h) =>
    h.project.milestones
      .filter((m) => !m.actualDate && milestoneDelay(m, today) > 0 && can.editProject(me!, h.project))
      .map((m) => {
        const title = `Lập kế hoạch bù tiến độ mốc "${m.name}"`;
        const given = tasks.find((t) => t.projectId === h.project.id && t.title === title && t.status !== "done");
        return {
          key: m.id,
          icon: Flag,
          tone: "late",
          title: `Mốc "${m.name}" chậm ${milestoneDelay(m, today)} ngày`,
          note: `${h.project.code} · hạn hợp đồng ${formatDate(m.plannedDate)}`,
          onOpen: () => router.push(`/projects/${h.project.id}`),
          action: {
            label: "Yêu cầu bù",
            done: given && "Đã giao",
            run: () =>
              newTask({
                title,
                projectId: h.project.id,
                directive: true,
                important: true,
                urgent: true,
                assigneeId: h.project.directorId ?? h.project.siteManagerId ?? null,
                dueDate: addDays(today, 2),
                description: `Nêu nguyên nhân chậm, số người và máy tăng thêm, ngày xong mới của mốc "${m.name}".`,
              }),
          },
        } satisfies Item;
      }),
  );

  const budget: Item[] = health
    .filter((h) => can.costs(me!, h.project) && h.budgetPct !== null && h.budgetPct > Math.min(100, h.progress + 10))
    .map((h) => ({
      key: `b-${h.project.id}`,
      icon: Wallet,
      tone: "late",
      title: `${h.project.name}: chi nhanh hơn tiến độ`,
      note: `Đã chi ${h.budgetPct}% ngân sách, tiến độ ${h.progress}%`,
      onOpen: () => router.push(`/projects/${h.project.id}`),
      action: { label: "Xem dự án", run: () => router.push(`/projects/${h.project.id}`) },
    }));

  const review: Item[] = reviewQueue.map((t) => ({
    key: t.id,
    icon: Hourglass,
    tone: "review",
    title: t.title,
    note: `${code(t)} · ${userById(t.assigneeId)?.name ?? "Chưa giao"} nộp ${formatDate(submittedAt(t)?.slice(0, 10) ?? t.updatedAt.slice(0, 10))}, chờ duyệt`,
    onOpen: () => openTask(t.id),
    action: { label: "Xem và duyệt", run: () => openReview([t.id]) },
  }));

  const late: Item[] = scoped
    .filter((t) => isOverdue(t, today) && t.status !== "review" && t.important && t.assigneeId !== me!.id && can.editTask(me!, t, projectById(t.projectId)))
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
    .map((t) => {
      const who = userById(t.assigneeId);
      const days = diffDays(today, t.dueDate!);
      const reminded = t.comments.some((c) => c.userId === me!.id && c.text.includes(REMIND) && c.createdAt.slice(0, 10) >= addDays(today, -1));
      return {
        key: t.id,
        icon: AlertTriangle,
        tone: "late",
        title: t.title,
        note: `${code(t)} · ${who?.name ?? "Chưa giao"} · trễ ${days} ngày`,
        onOpen: () => openTask(t.id),
        action: who
          ? {
              label: "Nhắc ngay",
              done: reminded ? "Đã nhắc" : undefined,
              run: async () => {
                await addComment(t, `@${who.name} ${REMIND} việc đã trễ ${days} ngày. Báo lại lý do và ngày xong mới trong hôm nay.`);
                toast(`Đã nhắc ${who.name}`, "success");
              },
            }
          : { label: "Chọn người làm", run: () => openTask(t.id) },
      } satisfies Item;
    });

  // Xen kẽ các loại để 6 dòng đầu có đủ mốc, ngân sách, việc chờ duyệt và việc trễ
  const top = [...milestones.slice(0, 2), ...budget.slice(0, 1), ...review.slice(0, 2), ...late.slice(0, 3)];
  const items = [...top, ...[...milestones, ...budget, ...review, ...late].filter((i) => !top.includes(i))];
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, 6);

  return (
    <Card className="mt-4">
      <CardTitle
        icon={Gavel}
        action={
          items.length > 6 && (
            <button className="text-xs font-semibold text-brand-text hover:underline" onClick={() => setAll(!all)}>
              {all ? "Thu gọn" : `Xem cả ${items.length}`}
            </button>
          )
        }
      >
        Cần bạn quyết
      </CardTitle>
      <div className="grid gap-px overflow-hidden rounded-b-2xl bg-line lg:grid-cols-2">
        {shown.map(({ key, icon: Icon, tone, title, note, onOpen, action }) => (
          <div key={key} className="flex items-center gap-3 bg-surface px-4 py-3">
            <span className={clsx("flex size-9 shrink-0 items-center justify-center rounded-xl", STYLE[tone])}>
              <Icon size={17} />
            </span>
            <button className="min-w-0 flex-1 text-left" onClick={onOpen}>
              <span className="line-clamp-3 text-sm font-semibold leading-snug hover:text-brand-text">{title}</span>
              <span className="num block text-xs text-ink-soft">{note}</span>
            </button>
            {action?.done ? (
              <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-text">
                <Check size={14} /> {action.done}
              </span>
            ) : (
              action && (
                <Button
                  size="sm"
                  className="shrink-0"
                  disabled={busy === key}
                  onClick={async () => {
                    setBusy(key);
                    try {
                      await action.run();
                    } finally {
                      setBusy("");
                    }
                  }}
                >
                  {action.label === "Nhắc ngay" && <BellRing size={14} />} {action.label}
                </Button>
              )
            )}
          </div>
        ))}
        {shown.length % 2 === 1 && <div className="hidden bg-surface lg:block" />}
      </div>
    </Card>
  );
}

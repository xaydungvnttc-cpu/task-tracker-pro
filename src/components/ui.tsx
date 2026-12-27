"use client";

import clsx from "clsx";
import { AlertTriangle, CalendarDays, Flame, Hourglass, Star, X, type LucideIcon } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { STATUS_LABEL, STATUS_STYLE } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { daysLeft, submittedAt } from "@/lib/tasks";
import type { Task, TaskStatus, User } from "@/lib/types";

/* Hệ thống thiết kế dùng chung: mọi màn hình chỉ dùng các thành phần trong file này */

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-8 px-2.5 text-xs" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-linear-to-b from-brand-500 to-brand-700 text-white shadow-md shadow-brand-700/20 hover:brightness-110",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-muted",
        variant === "ghost" && "text-ink-soft hover:bg-muted hover:text-ink",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        className,
      )}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("rounded-2xl border border-line bg-surface shadow-card", className)}>{children}</div>;
}

export function CardTitle({ children, action, icon: Icon }: { children: ReactNode; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
      <h3 className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-ink">
        {Icon && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-text dark:bg-brand-700/30">
            <Icon size={15} />
          </span>
        )}
        {children}
      </h3>
      {action}
    </div>
  );
}

export function Avatar({ user, size = 28 }: { user?: User; size?: number }) {
  const initials = user ? user.name.split(" ").slice(-2).map((w) => w[0]).join("") : "?";
  return (
    <span
      title={user?.name ?? "Chưa gán"}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-surface"
      style={{ width: size, height: size, fontSize: size * 0.38, background: user?.color ?? "#94a3b8" }}
    >
      {initials}
    </span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={clsx("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLE[status])}>{STATUS_LABEL[status]}</span>;
}

export function PriorityBadges({ task }: { task: Task }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {task.important && (
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-violet-100 px-1.5 py-0.5 text-[11px] font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
          <Star size={11} /> Quan trọng
        </span>
      )}
      {task.urgent && (
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-orange-100 px-1.5 py-0.5 text-[11px] font-medium text-orange-700 dark:bg-orange-950 dark:text-orange-300">
          <Flame size={11} /> Khẩn cấp
        </span>
      )}
    </span>
  );
}

/** Nhãn hạn chót: đỏ khi quá hạn, vàng khi còn ≤ 3 ngày */
export function DueBadge({ task, today }: { task: Task; today: string }) {
  if (!task.dueDate) return <span className="text-xs text-ink-soft">Không hạn</span>;
  const d = daysLeft(task, today)!;
  if (task.status === "review") {
    const sent = submittedAt(task);
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
        <Hourglass size={11} /> {sent ? `Nộp ${formatDate(sent)}` : "Chờ duyệt"}
      </span>
    );
  }
  const open = task.status !== "done";
  const base = !open ? formatDate(task.dueDate) : d < 0 ? `Trễ ${-d} ngày` : d === 0 ? "Hạn hôm nay" : d <= 7 ? `Còn ${d} ngày` : formatDate(task.dueDate);
  const text = task.dueTime && open && d >= 0 ? `${base} · ${task.dueTime}` : base;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full text-xs font-medium",
        open && d < 0 && "bg-red-100 px-2 py-0.5 text-red-700 dark:bg-red-950 dark:text-red-300",
        open && d >= 0 && d <= 3 && "bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
        (!open || d > 3) && "text-ink-soft",
      )}
    >
      {open && d < 0 ? <AlertTriangle size={11} /> : <CalendarDays size={11} />}
      {text}
    </span>
  );
}

/** mark: vạch mức cần đạt hôm nay, ví dụ đã làm 58% mà vạch ở 89% là đang chậm */
export function ProgressBar({ value, tone = "brand", mark, thick }: { value: number; tone?: "brand" | "green" | "red" | "blue"; mark?: number; thick?: boolean }) {
  const color = { brand: "bg-chart-doing", blue: "bg-chart-doing", green: "bg-chart-done", red: "bg-chart-late" }[tone];
  return (
    <div className="relative w-full">
      <div className={clsx("w-full overflow-hidden rounded-full bg-muted", thick ? "h-2.5" : "h-1.5")}>
        <div className={clsx("h-full rounded-full transition-all", color)} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      {mark !== undefined && <span className="absolute -bottom-1 -top-1 w-0.5 rounded bg-ink" style={{ left: `calc(${Math.min(99.5, mark)}% - 1px)` }} title={`Cần đạt hôm nay ${mark}%`} />}
    </div>
  );
}

/** Vòng % nhỏ trên ô số */
export function Ring({ value, color = "var(--chart-done)", size = 52, light }: { value: number; color?: string; size?: number; light?: boolean }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={`${value}%`} className="shrink-0">
      <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" stroke={light ? "rgb(255 255 255 / 0.25)" : "var(--muted)"} />
      <circle cx="24" cy="24" r={r} fill="none" strokeWidth="5" stroke={light ? "#fff" : color} strokeLinecap="round" strokeDasharray={`${(c * Math.min(100, value)) / 100} ${c}`} transform="rotate(-90 24 24)" opacity={value ? 1 : 0} />
      <text x="24" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill={light ? "#fff" : "var(--ink)"}>
        {value}%
      </text>
    </svg>
  );
}

export function AvatarStack({ users, max = 3, size = 26 }: { users: (User | undefined)[]; max?: number; size?: number }) {
  const list = users.filter((u): u is User => !!u);
  return (
    <span className="flex -space-x-2">
      {list.slice(0, max).map((u) => (
        <Avatar key={u.id} user={u} size={size} />
      ))}
      {list.length > max && (
        <span className="z-[1] inline-flex items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-ink-soft ring-2 ring-surface" style={{ width: size, height: size }}>
          +{list.length - max}
        </span>
      )}
    </span>
  );
}

const fieldCls = "field"; // khai báo ở globals.css để w-auto, h-8… truyền vào luôn thắng

export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(fieldCls, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(fieldCls, p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(fieldCls, "pr-8", p.className)} />;

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <label className={clsx("inline-flex cursor-pointer items-center gap-2 text-sm text-ink", disabled && "cursor-not-allowed opacity-60")}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx("relative h-5 w-9 shrink-0 rounded-full transition", checked ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-600")}
      >
        <span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
      {label}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-brand-100/60 p-1 thin-scroll dark:bg-muted">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={clsx(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition",
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.icon && <o.icon size={14} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Hộp nhỏ giữa màn hình, trên điện thoại trượt từ dưới lên */
export function Modal({ onClose, title, children, footer, wide }: { onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return createPortal(
    <div onClick={(e) => e.stopPropagation()} className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-steel-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={clsx("relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0 flex-1 font-semibold text-ink">{title}</div>
          <button onClick={onClose} className="rounded-full bg-muted p-2 text-ink-soft hover:text-ink" aria-label="Đóng">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Ngăn kéo bên phải trên máy tính, toàn màn hình trên điện thoại */
export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl animate-in">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 text-base font-semibold text-ink">{title}</div>
          <button onClick={onClose} className="rounded-lg p-2 text-ink-soft hover:bg-muted" aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
        {footer && <div className="border-t border-line px-4 py-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-ink-soft">{text}</div>;
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {desc && <p className="mt-0.5 text-sm text-ink-soft">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Nút cần bấm 2 lần (không dùng confirm() vì một số trình xem chặn hộp thoại) */
export function ConfirmButton({ label, confirmLabel, onConfirm, ...p }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & { label: ReactNode; confirmLabel: string; onConfirm: () => void; variant?: Variant; size?: "sm" | "md" }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <Button {...p} variant={armed ? "danger" : p.variant} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? confirmLabel : label}
    </Button>
  );
}

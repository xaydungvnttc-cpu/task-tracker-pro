"use client";

import clsx from "clsx";
import {
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  Copy,
  Ellipsis,
  Gauge,
  Grid2x2,
  Hourglass,
  KanbanSquare,
  LayoutDashboard,
  ListTodo,
  Loader2,
  LogOut,
  Menu,
  Paperclip,
  Plus,
  ScrollText,
  Search,
  Settings,
  Timer,
  Users,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/components/app-provider";
import { Logo } from "@/components/logo";
import { ReviewDialog } from "@/components/review-dialog";
import { RulesNotice } from "@/components/rules-notice";
import { SearchDialog } from "@/components/search-dialog";
import { TaskDrawer } from "@/components/task-drawer";
import { Avatar, Button, Select } from "@/components/ui";
import { auth } from "@/lib/backend";
import { OFFICE, OFFICE_LABEL, ROLE_LABEL, SCOPE_LABEL } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { seesAllProjects } from "@/lib/projects";
import { can } from "@/lib/rbac";
import { isOpen } from "@/lib/tasks";
import type { Project, Scope, User } from "@/lib/types";

type Badge = "mine" | "review";
/** Menu chia nhóm theo việc cần làm. mobile = có ở thanh dưới điện thoại, các mục khác nằm trong nút Thêm */
const NAV: { href: string; label: string; short?: string; icon: typeof Bell; mobile?: boolean; group: string; badge?: Badge; show?: (u: User, projects: Project[]) => boolean }[] = [
  { group: "Công việc", href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard, mobile: true },
  { group: "Công việc", href: "/today", label: "Việc của tôi", icon: CalendarCheck, mobile: true, badge: "mine" },
  { group: "Công việc", href: "/projects", label: "Dự án", icon: Building2, mobile: true },
  { group: "Công việc", href: "/tasks", label: "Danh sách việc", icon: ListTodo, badge: "review" },
  { group: "Công việc", href: "/kanban", label: "Bảng tiến độ", icon: KanbanSquare },
  { group: "Công việc", href: "/calendar", label: "Lịch biểu", icon: CalendarDays },
  { group: "Công việc", href: "/matrix", label: "Ma trận ưu tiên", icon: Grid2x2 },
  { group: "Điều hành", href: "/portfolio", label: "Điều hành công ty", icon: Gauge, show: can.viewReports },
  { group: "Điều hành", href: "/directives", label: "Sổ chỉ đạo", icon: ScrollText },
  { group: "Theo dõi", href: "/files", label: "Tệp & link", icon: Paperclip },
  { group: "Theo dõi", href: "/hours", label: "Giờ làm", icon: Timer },
  { group: "Theo dõi", href: "/costs", label: "Chi phí", icon: Wallet, show: (u, ps) => can.costs(u) || ps.some((p) => can.costs(u, p)) },
  { group: "Theo dõi", href: "/reports", label: "Báo cáo", icon: ChartColumn },
  { group: "Thiết lập", href: "/templates", label: "Mẫu & lặp lại", icon: Copy },
  { group: "Thiết lập", href: "/members", label: "Thành viên", icon: Users },
  { group: "Thiết lập", href: "/settings", label: "Cài đặt", icon: Settings },
  { group: "Trợ giúp", href: "/flows", label: "Lưu đồ quy trình", icon: Workflow },
  { group: "Trợ giúp", href: "/guide", label: "Hướng dẫn", icon: BookOpen },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { ready, me, mode, projects, tasks, today, reviewQueue, newTask, rulesOutdated } = useApp();
  const [searching, setSearching] = useState(false);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !me) router.replace("/login");
  }, [ready, me, router]);
  useEffect(() => setMenuOpen(false), [pathname]);
  // Ctrl K (hoặc ⌘K) mở ô tìm nhanh
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Lần đầu đăng nhập trên máy này thì mở Hướng dẫn một lần
  useEffect(() => {
    if (!me || me.pending) return;
    const key = `ttc:guide-seen:${me.id}`;
    try {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        router.push("/guide");
      }
    } catch {
      /* trình duyệt chặn lưu thì bỏ qua */
    }
  }, [me?.id, me?.pending]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready || !me)
    return (
      <div className="flex min-h-dvh items-center justify-center text-ink-soft">
        <Loader2 className="animate-spin" />
      </div>
    );

  // Tài khoản mới tự đăng nhập: chưa xem được gì cho tới khi Quản trị bấm Duyệt ở mục Thành viên
  if (me.pending)
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="max-w-sm rounded-xl border border-line bg-surface p-6 text-center shadow-sm">
          <div className="text-lg font-semibold">Tài khoản đang chờ duyệt</div>
          <p className="mt-2 text-sm text-ink-soft">
            Chào {me.name}. Để giữ an toàn dữ liệu công ty, Quản trị cần duyệt tài khoản ({me.email}) ở mục Thành viên. Duyệt xong anh chị tải lại trang là dùng được.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={() => location.reload()}>Tải lại</Button>
            <Button variant="ghost" onClick={() => auth.logout()}>Đăng xuất</Button>
          </div>
        </div>
      </div>
    );

  const nav = NAV.filter((n) => !n.show || n.show(me, projects));
  const badges: Record<Badge, number> = { mine: tasks.filter((t) => t.assigneeId === me.id && isOpen(t) && !!t.dueDate && t.dueDate <= today).length, review: reviewQueue.length };
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="min-h-dvh bg-bg lg:pl-60 print:pl-0">
      {/* Thanh bên: cố định trên máy tính, trượt ra trên điện thoại/iPad dọc */}
      <aside
        className={clsx(
          "photo-sidebar no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col text-white transition-transform lg:w-60 lg:translate-x-0",
          menuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-4">
          <Link href="/dashboard">
            <Logo light />
          </Link>
          <button className="rounded p-1 text-white/80 lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Đóng menu">
            <X size={18} />
          </button>
        </div>
        <div className="mx-3 mb-1">
          <ProjectPicker />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-1 [scrollbar-width:none]">
          {nav.map((n, i) => (
            <div key={n.href}>
              {n.group !== nav[i - 1]?.group && <div className={clsx("px-2 pb-1 text-[11px] font-medium text-white/60", i > 0 && "mt-3")}>{n.group}</div>}
              <Link
                href={n.href}
                className={clsx(
                  "flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13.5px] font-medium transition",
                  active(n.href) ? "bg-linear-to-r from-brand-500 to-brand-600 text-white shadow-lg shadow-black/20 ring-1 ring-white/15" : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <n.icon size={17} className="shrink-0" /> <span className="flex-1 truncate">{n.label}</span>
                {n.badge && badges[n.badge] > 0 && (
                  <span
                    className={clsx("num rounded-full px-1.5 text-[11px] font-bold leading-[18px]", n.badge === "review" ? "bg-safety-400 text-steel-900" : "bg-white/20 text-white")}
                    title={n.badge === "review" ? "Việc chờ bạn duyệt" : "Việc đến hạn hoặc quá hạn"}
                  >
                    {badges[n.badge]}
                  </span>
                )}
              </Link>
            </div>
          ))}
        </nav>
        <div className="shrink-0 bg-black/25 p-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Avatar user={me} size={34} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{me.name}</div>
              <div className="truncate text-xs text-white/70">
                {ROLE_LABEL[me.role]} · {me.department}
              </div>
            </div>
            <button onClick={() => auth.logout()} className="rounded-lg p-2 text-white/80 hover:bg-white/10" title="Đăng xuất" aria-label="Đăng xuất">
              <LogOut size={16} />
            </button>
          </div>
          {mode === "demo" && <div className="mt-2 rounded-md bg-safety-400 px-2 py-1 text-center text-[11px] font-medium text-steel-900">Bản dùng thử · dữ liệu lưu trên trình duyệt</div>}
        </div>
      </aside>
      {menuOpen && <div className="fixed inset-0 z-30 bg-steel-900/50 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <div className="relative isolate">
        {/* Ảnh đầu trang, tan dần vào nền */}
        <div className="photo-header no-print pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 opacity-25 sm:left-1/3 sm:opacity-70 dark:opacity-25" aria-hidden />
        <Header onMenu={() => setMenuOpen(true)} onSearch={() => setSearching(true)} />
        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-3 sm:px-6 lg:pb-10 print:p-0">
          {rulesOutdated && me.role === "owner" && <RulesNotice />}
          {children}
        </main>
      </div>

      {/* Thanh điều hướng dưới cho điện thoại: 4 mục chính và nút tạo việc ở giữa, bấm được bằng một tay */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {nav.filter((n) => n.mobile).slice(0, 2).map((n) => <BottomLink key={n.href} href={n.href} label={n.short ?? n.label} icon={n.icon} active={active(n.href)} />)}
        <div className="flex justify-center">
          {can.createTask(me) ? (
            <button onClick={() => newTask()} className="-mt-5 flex size-14 items-center justify-center rounded-2xl bg-linear-to-b from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-700/40" aria-label="Tạo việc">
              <Plus size={24} />
            </button>
          ) : (
            <button onClick={() => setSearching(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-ink-soft">
              <Search size={20} /> Tìm
            </button>
          )}
        </div>
        {nav.filter((n) => n.mobile).slice(2).map((n) => <BottomLink key={n.href} href={n.href} label={n.short ?? n.label} icon={n.icon} active={active(n.href)} />)}
        <button onClick={() => setMenuOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-ink-soft">
          <Ellipsis size={20} /> Thêm
        </button>
      </nav>

      <TaskDrawer />
      <ReviewDialog />
      {searching && <SearchDialog pages={nav} onClose={() => setSearching(false)} />}
    </div>
  );
}

function BottomLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Bell; active: boolean }) {
  return (
    <Link href={href} className={clsx("flex flex-col items-center gap-0.5 py-2 text-[11px]", active ? "font-semibold text-brand-text" : "text-ink-soft")}>
      <Icon size={20} /> {label}
    </Link>
  );
}

/** Chọn dự án: mọi màn hình (tổng quan, danh sách, bảng tiến độ, lịch…) chỉ hiện việc của dự án đang chọn */
function ProjectPicker() {
  const { projects, projectFilter, setProjectFilter, me } = useApp();
  const active = projects.filter((p) => p.status !== "done" || p.id === projectFilter).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return (
    <label className="block">
      <Select className="h-9 border-white/15 bg-white/12 py-0 text-xs font-semibold text-white backdrop-blur-sm [&>option]:text-slate-900" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="Chọn dự án">
        <option value="all">{seesAllProjects(me) ? "Cả công ty" : "Tất cả dự án của tôi"}</option>
        {active.map((p) => (
          <option key={p.id} value={p.id}>
            {p.code} · {p.name}
          </option>
        ))}
        <option value={OFFICE}>{OFFICE_LABEL}</option>
      </Select>
    </label>
  );
}

function Header({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const { me, scope, setScope, newTask, reviewQueue, openReview } = useApp();
  const scopes = Object.keys(SCOPE_LABEL) as Scope[];
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const chip = "rounded-xl border border-line bg-surface/95 text-ink-soft shadow-sm hover:text-ink";
  return (
    <header className={clsx("no-print sticky top-0 z-20 flex h-16 items-center gap-2 px-4 transition sm:px-6", scrolled && "border-b border-line bg-bg/90 backdrop-blur")}>
      <button onClick={onMenu} className={clsx(chip, "p-2.5 lg:hidden")} aria-label="Mở menu">
        <Menu size={18} />
      </button>
      <button onClick={onSearch} className={clsx(chip, "flex items-center gap-2 p-2.5 text-sm sm:w-72 sm:px-3 sm:py-2.5")} aria-label="Tìm nhanh">
        <Search size={17} />
        <span className="hidden flex-1 text-left sm:inline">Tìm việc, dự án, tệp…</span>
        <kbd className="hidden rounded-md border border-line px-1.5 text-[10px] font-medium lg:inline">Ctrl K</kbd>
      </button>
      <div className="flex-1" />
      {reviewQueue.length > 0 && (
        <button onClick={() => openReview(reviewQueue.map((t) => t.id))} className="flex h-10 items-center gap-1.5 rounded-xl bg-safety-400 px-3 text-xs font-semibold text-steel-900 shadow-sm hover:brightness-105" title="Duyệt lần lượt các việc đang chờ">
          <Hourglass size={15} /> <span className="hidden sm:inline">Chờ duyệt</span> {reviewQueue.length}
        </button>
      )}
      {/* Bộ lọc phạm vi áp dụng cho mọi màn hình */}
      <Select className="h-10 w-auto max-w-32 bg-surface/95 py-1 text-xs font-medium shadow-sm sm:max-w-none" value={scope} onChange={(e) => setScope(e.target.value as Scope)} aria-label="Phạm vi xem">
        {scopes.map((s) => (
          <option key={s} value={s}>
            {s === "team" ? "Phòng tôi" : SCOPE_LABEL[s]}
          </option>
        ))}
      </Select>
      <NotificationBell />
      {can.createTask(me!) && (
        <span className="hidden sm:block">
          <Button variant="primary" className="px-3.5" onClick={() => newTask()}>
            <Plus size={16} /> Tạo việc
          </Button>
        </span>
      )}
    </header>
  );
}

function NotificationBell() {
  const { notifications, markRead, openTask } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = notifications.filter((n) => !n.read);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative rounded-xl border border-line bg-surface/95 p-2.5 text-ink-soft shadow-sm hover:text-ink" aria-label="Thông báo">
        <Bell size={18} />
        {unread.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-14 z-50 max-h-[70vh] overflow-hidden rounded-xl border border-line bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-semibold">Thông báo</span>
            {unread.length > 0 && (
              <button className="text-xs font-medium text-brand-text" onClick={() => markRead(unread.map((n) => n.id))}>
                Đánh dấu đã đọc
              </button>
            )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-soft">Chưa có thông báo</p>}
            {notifications.slice(0, 50).map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  markRead([n.id]);
                  if (n.taskId) openTask(n.taskId);
                  setOpen(false);
                }}
                className={clsx("block w-full border-b border-line px-4 py-2.5 text-left hover:bg-muted", !n.read && "bg-brand-50/60 dark:bg-brand-700/10")}
              >
                <div className="flex items-center gap-2 text-sm font-medium">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                  {n.title}
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{n.body}</div>
                <div className="mt-0.5 text-[11px] text-ink-soft">{formatDateTime(n.createdAt)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

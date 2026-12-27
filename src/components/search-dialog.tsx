"use client";

import clsx from "clsx";
import { Building2, Search, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { useApp } from "./app-provider";
import { FileIcon, FileLink } from "./files";
import { Avatar, DueBadge, Modal } from "./ui";
import { collectFiles } from "@/lib/collect-files";
import { plain } from "@/lib/text";

/** Tìm nhanh toàn app, gõ không dấu vẫn ra: "nghiem thu" tìm được "Nghiệm thu" */
export function SearchDialog({ pages, onClose }: { pages: { href: string; label: string; icon: LucideIcon }[]; onClose: () => void }) {
  const { tasks, projects, users, costs, incomes, today, openTask, userById } = useApp();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const files = useMemo(() => collectFiles(tasks, projects, [...costs, ...incomes]), [tasks, projects, costs, incomes]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const hit = (s: string) => words.every((w) => plain(s).includes(w));

  type Item = { key: string; group: string; node: ReactNode; go?: () => void };
  const go = (href: string) => () => (onClose(), router.push(href));
  const items: Item[] = !words.length
    ? pages.map((p) => ({ key: p.href, group: "Mở nhanh", node: <Row icon={<p.icon size={17} />} text={p.label} />, go: go(p.href) }))
    : [
        ...projects.filter((p) => hit(`${p.code} ${p.name} ${p.client}`)).slice(0, 5).map((p) => ({ key: p.id, group: "Dự án", node: <Row icon={<Building2 size={17} style={{ color: p.color }} />} text={p.name} sub={p.code} />, go: go(`/projects/${p.id}`) })),
        ...tasks
          .filter((t) => hit(t.title))
          .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
          .slice(0, 12)
          .map((t) => ({ key: t.id, group: "Công việc", node: <Row icon={<Avatar user={userById(t.assigneeId)} size={24} />} text={t.title} end={<DueBadge task={t} today={today} />} />, go: () => (onClose(), openTask(t.id)) })),
        ...files.filter((f) => hit(f.link.label)).slice(0, 6).map((f) => ({ key: f.key, group: "Tệp & link", node: <Row icon={<FileIcon link={f.link} />} text={<FileLink link={f.link} className="hover:underline" />} sub={f.from} /> })),
        ...users.filter((u) => hit(`${u.name} ${u.title ?? ""}`)).slice(0, 5).map((u) => ({ key: u.id, group: "Nhân sự", node: <Row icon={<Avatar user={u} size={24} />} text={u.name} sub={u.title ?? u.department} />, go: go("/members") })),
        ...pages.filter((p) => hit(p.label)).map((p) => ({ key: p.href, group: "Trang", node: <Row icon={<p.icon size={17} />} text={p.label} />, go: go(p.href) })),
      ];
  const sel = Math.min(at, items.length - 1);

  return (
    <Modal
      wide
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Search size={18} className="text-ink-soft" />
          <input
            autoFocus
            className="w-full bg-transparent text-base font-medium outline-none placeholder:text-ink-soft"
            placeholder="Tìm việc, dự án, tệp, người…"
            value={q}
            onChange={(e) => (setQ(e.target.value), setAt(0))}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") (e.preventDefault(), setAt(Math.min(items.length - 1, sel + 1)));
              if (e.key === "ArrowUp") (e.preventDefault(), setAt(Math.max(0, sel - 1)));
              if (e.key === "Enter") items[sel]?.go?.();
            }}
          />
        </span>
      }
    >
      {items.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">Không tìm thấy “{q}”</p>}
      {items.map((it, i) => (
        <div key={it.group + it.key}>
          {it.group !== items[i - 1]?.group && <div className={clsx("px-2 pb-1 text-xs font-semibold text-ink-soft", i > 0 && "mt-3")}>{it.group}</div>}
          <div role="button" tabIndex={-1} onClick={it.go} onMouseEnter={() => setAt(i)} className={clsx("cursor-pointer rounded-xl px-2 py-2", i === sel && "bg-muted")}>
            {it.node}
          </div>
        </div>
      ))}
    </Modal>
  );
}

function Row({ icon, text, sub, end }: { icon: ReactNode; text: ReactNode; sub?: string; end?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="flex w-8 shrink-0 justify-center text-ink-soft">{icon}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{text}</span>
      {sub && <span className="max-w-[40%] truncate text-xs text-ink-soft">{sub}</span>}
      {end}
    </div>
  );
}

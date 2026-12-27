"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { useApp } from "./app-provider";
import { Input, Select } from "./ui";
import { OFFICE, OFFICE_LABEL } from "@/lib/constants";
import { addDays, addMonths, endOfMonth, endOfQuarter, formatDate, startOfMonth, startOfQuarter, startOfWeek } from "@/lib/dates";

export type RangeKey = "week" | "month" | "last" | "quarter" | "year" | "all" | "custom";
const LABEL: Record<RangeKey, string> = { week: "Tuần này", month: "Tháng này", last: "Tháng trước", quarter: "Quý này", year: "Năm nay", all: "Tất cả thời gian", custom: "Chọn ngày…" };

export function rangeOf(k: RangeKey, today: string): [string, string] {
  switch (k) {
    case "week":
      return [startOfWeek(today), addDays(startOfWeek(today), 6)];
    case "last":
      return [addMonths(startOfMonth(today), -1), endOfMonth(addMonths(startOfMonth(today), -1))];
    case "quarter":
      return [startOfQuarter(today), endOfQuarter(today)];
    case "year":
      return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`];
    case "all":
      return ["0000-01-01", "9999-12-31"];
    default:
      return [startOfMonth(today), endOfMonth(today)];
  }
}

/** Khoảng thời gian dùng chung cho Tệp, Giờ làm, Chi phí, Báo cáo */
export function useRange(initial: RangeKey) {
  const { today } = useApp();
  const [key, setKey] = useState<RangeKey>(initial);
  const [custom, setCustom] = useState(rangeOf("month", today));
  const [from, to] = key === "custom" ? custom : rangeOf(key, today);
  const label = key === "all" ? "Tất cả thời gian" : `${formatDate(from, true)} – ${formatDate(to, true)}`;
  const control = (
    <span className="no-print inline-flex flex-wrap items-center gap-1.5">
      <Select className="h-10 w-auto py-0 text-sm" value={key} onChange={(e) => setKey(e.target.value as RangeKey)} aria-label="Khoảng thời gian">
        {(Object.keys(LABEL) as RangeKey[]).map((k) => (
          <option key={k} value={k}>
            {LABEL[k]}
          </option>
        ))}
      </Select>
      {key === "custom" && (
        <>
          <Input type="date" className="h-10 w-auto py-0" value={custom[0]} onChange={(e) => e.target.value && setCustom([e.target.value, custom[1]])} aria-label="Từ ngày" />
          <Input type="date" className="h-10 w-auto py-0" value={custom[1]} min={custom[0]} onChange={(e) => e.target.value && setCustom([custom[0], e.target.value])} aria-label="Đến ngày" />
        </>
      )}
    </span>
  );
  return { from, to, label, control };
}

/** Cùng một bộ lọc dự án với ô chọn ở thanh bên */
export function ProjectSelect({ office = true }: { office?: boolean }) {
  const { projects, projectFilter, setProjectFilter } = useApp();
  return (
    <Select className="no-print h-10 w-auto max-w-56 py-0 text-sm" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="Dự án">
      <option value="all">Mọi dự án</option>
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.code} · {p.name}
        </option>
      ))}
      {office && <option value={OFFICE}>{OFFICE_LABEL}</option>}
    </Select>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder: string }) {
  return (
    <span className="no-print relative min-w-44 flex-1 sm:max-w-xs">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
      <Input className="h-10 pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </span>
  );
}

export function ProjectTag({ id }: { id: string | null | undefined }) {
  const { projectById } = useApp();
  const p = projectById(id);
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="size-2 shrink-0 rounded-full" style={{ background: p?.color ?? "var(--chart-idle)" }} />
      <span className="truncate">{p?.name ?? OFFICE_LABEL}</span>
    </span>
  );
}

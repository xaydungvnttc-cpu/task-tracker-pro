"use client";

import clsx from "clsx";
import { useState, type ReactNode } from "react";
import { EmptyState } from "./ui";

/* Biểu đồ dùng chung cho Tổng quan, Dự án, Báo cáo. Màu lấy từ --chart-* ở globals.css */

export interface Series {
  name: string;
  color: string; // ví dụ "var(--chart-done)"
}
const int = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-soft">
      {series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <i className="size-2.5 rounded-[3px]" style={{ background: s.color, printColorAdjust: "exact" }} /> {s.name}
        </span>
      ))}
    </div>
  );
}

function Tip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx("no-print pointer-events-none absolute z-20 hidden whitespace-nowrap rounded-lg bg-steel-900 px-2.5 py-1.5 text-left text-xs font-medium text-white shadow-lg group-hover:block group-focus-visible:block", className)}>
      {children}
    </span>
  );
}

/** Vòng tròn trạng thái: số tổng ở giữa, bấm một phần để mở danh sách */
export function Donut({ parts, label, onPick }: { parts: (Series & { value: number; key: string })[]; label: string; onPick?: (key: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  if (!total) return <EmptyState text="Chưa có việc nào" />;
  const R = 62;
  const C = 2 * Math.PI * R;
  const gap = shown.length > 1 ? 3 : 0;
  let at = 0;
  const focus = shown.find((p) => p.key === hover);
  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 160 160" className="w-full max-w-52" role="img" aria-label={`${label}: ${parts.map((p) => `${p.name} ${p.value}`).join(", ")}`}>
        {shown.map((p) => {
          const len = (p.value / total) * C;
          const from = at;
          at += len;
          return (
            <circle
              key={p.key}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth={hover === p.key ? 27 : 23}
              strokeDasharray={`${Math.max(1, len - gap)} ${C}`}
              strokeDashoffset={-from}
              transform="rotate(-90 80 80)"
              className={clsx("transition-all", onPick && "cursor-pointer")}
              onMouseEnter={() => setHover(p.key)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onPick?.(p.key)}
            />
          );
        })}
        <text x="80" y="72" textAnchor="middle" fontSize="10" fill="var(--ink-soft)">
          {focus?.name ?? label}
        </text>
        <text x="80" y="95" textAnchor="middle" fontSize="24" fontWeight="700" fill="var(--ink)">
          {int(focus?.value ?? total)}
        </text>
      </svg>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {parts.map((p) => (
          <button key={p.key} type="button" disabled={!onPick} onClick={() => onPick?.(p.key)} onMouseEnter={() => setHover(p.key)} onMouseLeave={() => setHover(null)} className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-ink-soft enabled:hover:bg-muted">
            <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} /> <span className="flex-1 truncate">{p.name}</span> <b className="num text-ink">{int(p.value)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Cột đứng đặt cạnh nhau, ví dụ việc tạo mới và hoàn thành theo tuần */
export function Columns({ data, series, height = 168, format = int }: { data: { label: string; values: number[]; tip?: string }[]; series: Series[]; height?: number; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  return (
    <div className="space-y-3">
      <div className="relative flex gap-1" style={{ height }}>
        {[0.5, 1].map((g) => (
          <span key={g} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${g * 86}%` }} aria-hidden />
        ))}
        {data.map((d) => (
          <div key={d.label} tabIndex={0} className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] rounded-lg outline-none hover:bg-muted/60">
            <Tip className="bottom-full left-1/2 mb-1 -translate-x-1/2">
              <b>{d.tip ?? d.label}</b>
              {series.map((s, i) => (
                <span key={s.name} className="block">
                  {s.name}: {format(d.values[i])}
                </span>
              ))}
            </Tip>
            {d.values.map((v, i) => (
              <span key={i} className="flex h-full max-w-6 flex-1 flex-col items-center justify-end">
                <span className="num text-[11px] font-semibold leading-4">{v ? format(v) : ""}</span>
                <span className="w-full rounded-t" style={{ height: `${(v / max) * 86}%`, minHeight: v ? 3 : 0, background: series[i].color, printColorAdjust: "exact" }} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="!mt-0 flex gap-1 border-t border-line pt-1">
        {data.map((d) => (
          <span key={d.label} className="num min-w-0 flex-1 truncate text-center text-[11px] text-ink-soft">
            {d.label}
          </span>
        ))}
      </div>
      {series.length > 1 && <Legend series={series} />}
    </div>
  );
}

/**
 * Thanh ngang có tên ở bên trái.
 * stacked: các phần nối tiếp nhau (xong + đang làm + trễ); không stacked: đặt cạnh nhau để so (thực tế và kế hoạch).
 */
export function Rows({ data, series, stacked, format = int, max: fixed }: { data: { key: string; label: ReactNode; values: number[] }[]; series: Series[]; stacked?: boolean; format?: (n: number) => string; max?: number }) {
  if (!data.length) return <EmptyState text="Chưa có dữ liệu trong khoảng này" />;
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const max = fixed ?? Math.max(1, ...data.map((d) => (stacked ? sum(d.values) : Math.max(...d.values))));
  return (
    <div className="space-y-3">
      {series.length > 1 && <Legend series={series} />}
      <div className="space-y-2.5">
        {data.map((d) => (
          <div key={d.key} tabIndex={0} className="group relative grid grid-cols-[minmax(84px,28%)_1fr] items-center gap-3 rounded-lg outline-none hover:bg-muted/60">
            <Tip className="bottom-full left-[30%] mb-0.5">
              {series.map((s, i) => (
                <span key={s.name} className="block">
                  {s.name}: {format(d.values[i])}
                </span>
              ))}
            </Tip>
            <span className="min-w-0 truncate text-xs font-medium">{d.label}</span>
            {stacked ? (
              <span className="flex items-center gap-2">
                <span className="flex h-4 gap-[2px] overflow-hidden rounded" style={{ width: `${(sum(d.values) / max) * 82}%` }}>
                  {d.values.map((v, i) => (v ? <span key={i} style={{ flex: v, background: series[i].color, printColorAdjust: "exact" }} /> : null))}
                </span>
                <span className="num whitespace-nowrap text-xs font-semibold">{format(sum(d.values))}</span>
              </span>
            ) : (
              <span className="space-y-[2px]">
                {d.values.map((v, i) => (
                  <span key={i} className="flex items-center gap-2">
                    <span className="h-2.5 rounded-r" style={{ width: `${(Math.min(v, max) / max) * 82}%`, minWidth: v ? 2 : 0, background: series[i].color, printColorAdjust: "exact" }} />
                    <span className="num whitespace-nowrap text-[11px] font-semibold leading-3">{format(v)}</span>
                  </span>
                ))}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

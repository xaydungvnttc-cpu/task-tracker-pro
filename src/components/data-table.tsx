"use client";

import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, EmptyState } from "./ui";
import { formatDate, todayISO } from "@/lib/dates";
import { downloadXlsx, type ColType } from "@/lib/xlsx";

/**
 * Bảng dữ liệu dùng chung cho Tệp, Giờ làm, Chi phí, Báo cáo, việc của dự án.
 * Khai báo cột một lần thì màn hình, dòng tổng và file Excel cùng lấy một nguồn số liệu.
 */
export interface Col<T> {
  key: string;
  label: string;
  get: (r: T) => string | number | null;
  type?: ColType;
  render?: (r: T) => ReactNode;
  /** Cộng dồn ở dòng cuối; hàm để định dạng số tổng */
  total?: (sum: number) => string;
  width?: number; // độ rộng cột trong Excel
  noSort?: boolean;
  /** Trên điện thoại mỗi dòng thành một thẻ: "main" là tên thẻ (mặc định cột đầu), "end" là số nổi bật góc phải */
  card?: "main" | "end";
}

const showNum = (n: number, t: ColType) => (t === "pct" ? `${Math.round(n)}%` : n.toLocaleString("vi-VN", { maximumFractionDigits: t === "dec" ? 1 : 0 }));

export function exportTable<T>(filename: string, title: string, note: string, cols: Col<T>[], rows: T[]) {
  downloadXlsx(
    `${filename}-${todayISO()}`,
    title,
    note,
    cols.map((c) => ({ header: c.label, type: c.type, width: c.width, total: !!c.total })),
    rows.map((r) => cols.map((c) => c.get(r))),
  );
}

export function ExportButton<T>(p: { filename: string; title: string; note: string; cols: Col<T>[]; rows: T[] }) {
  return (
    <Button size="sm" className="h-9" disabled={!p.rows.length} onClick={() => exportTable(p.filename, p.title, p.note, p.cols, p.rows)}>
      <FileSpreadsheet size={15} /> Xuất Excel
    </Button>
  );
}

export function DataTable<T>({
  cols,
  rows,
  rowKey,
  onRow,
  empty,
  pageSize = 15,
  sort: initial,
  minWidth = 760,
  selected,
  onSelect,
}: {
  cols: Col<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  onRow?: (r: T) => void;
  empty: string;
  pageSize?: number;
  sort?: { key: string; desc?: boolean };
  minWidth?: number;
  selected?: Set<string>;
  onSelect?: (s: Set<string>) => void;
}) {
  const [sort, setSort] = useState(initial);
  const [page, setPage] = useState(0);
  const col = cols.find((c) => c.key === sort?.key);
  const sorted = col
    ? [...rows].sort((a, b) => {
        const x = col.get(a);
        const y = col.get(b);
        if (x === y) return 0;
        if (x === null || x === "") return 1; // ô trống luôn xuống cuối
        if (y === null || y === "") return -1;
        const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi");
        return sort!.desc ? -d : d;
      })
    : rows;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const at = Math.min(page, pages - 1);
  const view = sorted.slice(at * pageSize, (at + 1) * pageSize);
  const right = (c: Col<T>) => !!c.type && c.type !== "text" && c.type !== "date";
  const allOn = !!selected && view.length > 0 && view.every((r) => selected.has(rowKey(r)));

  const cell = (c: Col<T>, r: T) => {
    const v = c.get(r);
    return c.render ? c.render(r) : v === null || v === "" ? <span className="text-ink-soft">–</span> : typeof v === "number" ? showNum(v, c.type ?? "int") : c.type === "date" ? formatDate(v, true) : v;
  };
  const toggle = (k: string) => {
    const s = new Set(selected);
    if (!s.delete(k)) s.add(k);
    onSelect!(s);
  };
  const main = cols.find((c) => c.card === "main") ?? cols[0];
  const end = cols.find((c) => c.card === "end");
  const rest = cols.filter((c) => c !== main && c !== end);
  const sum = (c: Col<T>) => c.total!(rows.reduce((s, r) => s + (Number(c.get(r)) || 0), 0));

  if (!rows.length) return <EmptyState text={empty} />;
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      {/* Điện thoại: mỗi dòng một thẻ, không phải kéo ngang */}
      <div className="divide-y divide-line sm:hidden print:hidden">
        {view.map((r) => {
          const k = rowKey(r);
          return (
            <div key={k} onClick={onRow && (() => onRow(r))} className={clsx("flex items-start gap-3 px-4 py-3 text-sm", onRow && "cursor-pointer active:bg-muted")}>
              {selected && <input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand-600" aria-label="Chọn dòng" checked={selected.has(k)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(k)} />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 font-medium">{cell(main, r)}</div>
                  {end && <div className="num shrink-0 font-semibold">{cell(end, r)}</div>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                  {rest.map((c) => {
                    const v = c.get(r);
                    if (v === null || v === "") return null;
                    return (
                      <span key={c.key} className="inline-flex max-w-full items-center gap-1.5">
                        {(right(c) || (c.type === "date" && !c.render)) && <span className="whitespace-nowrap text-ink-soft">{c.label}</span>}
                        <span className="num min-w-0">{cell(c, r)}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
        {cols.some((c) => c.total) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 bg-muted/60 px-4 py-3 text-xs">
            <b>Tổng cộng</b>
            {cols.filter((c) => c.total).map((c) => (
              <span key={c.key} className="num">
                <span className="text-ink-soft">{c.label}</span> <b>{sum(c)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="hidden overflow-x-auto thin-scroll sm:block print:block">
        <table className="w-full text-sm" style={{ minWidth }}>
          <thead className="bg-muted text-xs text-ink-soft">
            <tr>
              {selected && (
                <th className="no-print w-9 py-2.5 pl-4">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    aria-label="Chọn cả trang"
                    checked={allOn}
                    onChange={() => {
                      const s = new Set(selected);
                      view.forEach((r) => (allOn ? s.delete(rowKey(r)) : s.add(rowKey(r))));
                      onSelect!(s);
                    }}
                  />
                </th>
              )}
              {cols.map((c) => (
                <th key={c.key} className={clsx("whitespace-nowrap px-3 py-2.5 font-semibold first:pl-4 last:pr-4", right(c) ? "text-right" : "text-left")} aria-sort={sort?.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined}>
                  <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort({ key: c.key, desc: sort?.key === c.key ? !sort.desc : right(c) || c.type === "date" })}>
                    {c.label}
                    {sort?.key === c.key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {view.map((r) => {
              const k = rowKey(r);
              return (
                <tr key={k} onClick={onRow && (() => onRow(r))} className={clsx(onRow && "cursor-pointer", "hover:bg-muted/60")}>
                  {selected && (
                    <td className="no-print py-2.5 pl-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="size-4 accent-brand-600"
                        aria-label="Chọn dòng"
                        checked={selected.has(k)}
                        onChange={() => toggle(k)}
                      />
                    </td>
                  )}
                  {cols.map((c) => (
                    <td key={c.key} className={clsx("px-3 py-2.5 first:pl-4 last:pr-4", right(c) && "num text-right", c.type === "date" && "num whitespace-nowrap")}>
                      {cell(c, r)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {cols.some((c) => c.total) && (
            <tfoot className="border-t-2 border-line bg-muted/60 font-bold">
              <tr>
                {selected && <td className="no-print" />}
                {cols.map((c, i) => (
                  <td key={c.key} className={clsx("whitespace-nowrap px-3 py-2.5 first:pl-4 last:pr-4", right(c) && "num text-right")}>
                    {c.total ? sum(c) : i === 0 ? "Tổng cộng" : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {pages > 1 && (
        <div className="no-print flex items-center justify-between gap-2 border-t border-line px-4 py-2 text-xs text-ink-soft">
          <span className="num">
            Hiển thị {at * pageSize + 1}–{Math.min(rows.length, (at + 1) * pageSize)} / {rows.length}
          </span>
          <span className="flex items-center gap-1">
            <Button size="sm" variant="ghost" disabled={!at} onClick={() => setPage(at - 1)} aria-label="Trang trước">
              <ChevronLeft size={15} />
            </Button>
            <span className="num rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white">{at + 1}</span>
            <span className="num">/ {pages}</span>
            <Button size="sm" variant="ghost" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label="Trang sau">
              <ChevronRight size={15} />
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}

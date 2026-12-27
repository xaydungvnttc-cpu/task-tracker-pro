"use client";

import clsx from "clsx";
import { ChevronDown, ChevronRight, FolderCheck, Plus, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "./app-provider";
import { Columns } from "./charts";
import { useSampleText } from "./project-bits";
import { DataTable, exportTable, ExportButton, type Col } from "./data-table";
import { FileBox, FileIcon, FileLink } from "./files";
import { SearchBox } from "./filters";
import { Button, Card, CardTitle, EmptyState, Modal, ProgressBar, Segmented } from "./ui";
import { formatDate } from "@/lib/dates";
import { DOSSIER_GROUPS, DOSSIER_STATE_LABEL, isTtcForm, NEED_LABEL, type DossierRow, type DossierState } from "@/lib/dossier";
import { METRIC_GROUPS, monthlyRows, projectMetrics, type Metric, type MetricLink, type MonthRow, type ProjectMetrics, type Tone } from "@/lib/metrics";
import { formatHours, shortMoney } from "@/lib/money";
import { can } from "@/lib/rbac";
import { plain } from "@/lib/text";
import type { Project } from "@/lib/types";

/** Hai mục Chỉ số và Hồ sơ trong trang dự án. Mọi số lấy từ src/lib/metrics.ts và src/lib/dossier.ts */

export function useProjectMetrics(p: Project): ProjectMetrics {
  const { tasks, costs, incomes, today } = useApp();
  return useMemo(() => projectMetrics(p, tasks, costs, incomes, today), [p, tasks, costs, incomes, today]);
}

const TONE: Record<Tone, string> = {
  good: "bg-emerald-500",
  warn: "bg-amber-400",
  bad: "bg-red-600",
  none: "bg-slate-300 dark:bg-slate-600",
};
const TONE_LABEL: Record<Tone, string> = { good: "Đạt", warn: "Cần chú ý", bad: "Không đạt", none: "Thông tin" };

export function MetricsTab({ p, m, onOpen }: { p: Project; m: ProjectMetrics; onOpen: (l: MetricLink) => void }) {
  const { tasks, costs, incomes, today, me } = useApp();
  const money = can.costs(me!, p);
  const sample = useSampleText([p]);
  const list = m.list.filter((x) => money || !x.money);
  const months = monthlyRows(p, tasks, costs, incomes, m.health, today);
  const cols: Col<MonthRow>[] = [
    { key: "m", label: "Tháng", width: 12, get: (r) => r.label },
    { key: "e", label: "Cần đạt", type: "pct", get: (r) => r.expected },
    { key: "p", label: "Tiến độ", type: "pct", get: (r) => r.progress },
    { key: "d", label: "Việc xong", type: "int", get: (r) => r.done, total: String },
    { key: "o", label: "Đúng hạn", type: "pct", get: (r) => r.onTimeRate },
    { key: "h", label: "Giờ làm", type: "dec", get: (r) => r.hours, total: formatHours },
    ...(money
      ? ([
          { key: "a", label: "Nghiệm thu (đ)", type: "int", width: 20, get: (r) => r.accepted, render: (r) => shortMoney(r.accepted), total: shortMoney },
          { key: "c", label: "Đã thu (đ)", type: "int", width: 20, get: (r) => r.collected, render: (r) => shortMoney(r.collected), total: shortMoney },
          { key: "s", label: "Đã chi (đ)", type: "int", width: 20, get: (r) => r.spent, render: (r) => shortMoney(r.spent), total: shortMoney },
          { key: "l", label: "Chi lũy kế (đ)", type: "int", width: 20, get: (r) => r.spentSum, render: (r) => shortMoney(r.spentSum) },
        ] as Col<MonthRow>[])
      : []),
  ];
  const metricCols: Col<Metric>[] = [
    { key: "g", label: "Nhóm", width: 22, get: (x) => x.group },
    { key: "l", label: "Chỉ số", width: 32, get: (x) => x.label },
    { key: "v", label: "Giá trị", width: 18, get: (x) => x.text },
    { key: "t", label: "Đánh giá", width: 14, get: (x) => (x.raw === null ? "Chưa có" : TONE_LABEL[x.tone]) },
    { key: "h", label: "Cách tính", width: 70, get: (x) => x.how },
  ];
  const chart = months.slice(-12);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-soft">
          Tự tính {p.startDate ? `từ ${formatDate(p.startDate, true)} ` : ""}đến {formatDate(today, true)}. Bấm vào một chỉ số để mở phần số liệu gốc.
        </p>
        <Button size="sm" className="h-9" onClick={() => exportTable(`chi-so-${p.code.toLowerCase()}`, `Chỉ số dự án ${p.name}`, [`Tính tới ${formatDate(today, true)}`, sample].filter(Boolean).join(". "), metricCols, list)}>
          Xuất Excel
        </Button>
      </div>
      {METRIC_GROUPS.map((g) => {
        const xs = list.filter((x) => x.group === g);
        return xs.length ? (
          <section key={g}>
            <h2 className="mb-2 text-sm font-bold">{g}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {xs.map((x) => (
                <button key={x.key} onClick={() => onOpen(x.link)} className="group flex flex-col rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition hover:border-brand-500">
                  <span className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                    <i className={clsx("size-2.5 shrink-0 rounded-full", TONE[x.tone])} title={x.raw === null ? "Chưa có dữ liệu" : TONE_LABEL[x.tone]} />
                    <span className="flex-1">{x.label}</span>
                    <ChevronRight size={14} className="opacity-50 group-hover:opacity-100" />
                  </span>
                  <b className={clsx("num mt-1.5 text-2xl", x.raw === null ? "text-base text-ink-soft" : x.tone === "bad" && "text-red-600 dark:text-red-400")}>{x.text}</b>
                  <span className="mt-1 text-xs text-ink-soft">{x.how}</span>
                </button>
              ))}
            </div>
          </section>
        ) : null;
      })}
      {months.length > 0 && (
        <>
          <Card>
            <CardTitle icon={TrendingUp}>Tiến độ cuối mỗi tháng (%)</CardTitle>
            <div className="p-4 pt-6">
              <Columns data={chart.map((r) => ({ label: r.label, values: [r.expected ?? 0, r.progress ?? 0] }))} series={[{ name: "Cần đạt", color: "var(--chart-idle)" }, { name: "Thực tế", color: "var(--chart-done)" }]} />
            </div>
          </Card>
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Diễn biến từng tháng từ khi khởi công</h2>
              <ExportButton filename={`dien-bien-${p.code.toLowerCase()}`} title={`Diễn biến dự án ${p.name}`} note={[`Tính tới ${formatDate(today, true)}`, sample].filter(Boolean).join(". ")} cols={cols} rows={months} />
            </div>
            <DataTable cols={cols} rows={months} rowKey={(r) => r.month} pageSize={60} empty="" minWidth={money ? 980 : 600} />
          </section>
        </>
      )}
    </div>
  );
}

/* ---------------- Hồ sơ, biểu mẫu ---------------- */

const STATE_STYLE: Record<DossierState, string> = {
  ok: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  partial: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  missing: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  later: "bg-muted text-ink-soft",
  event: "bg-muted text-ink-soft",
  skip: "bg-muted text-ink-soft",
};
/** Tìm trong Drive của người đang dùng, không gắn link riêng của công ty vào mã nguồn công khai */
const FORM_BOOK = "https://drive.google.com/drive/search?q=TTC-BM-2026";

export function DossierTab({ p, m }: { p: Project; m: ProjectMetrics }) {
  const { me, today, newTask, saveProject } = useApp();
  const [show, setShow] = useState<"lack" | "all">("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const d = m.dossier;
  const sample = useSampleText([p]);
  const editable = can.editProject(me!, p);
  const rows = d.rows.filter((r) => (show === "all" || r.state === "missing" || r.state === "partial") && plain(`${r.item.id} ${r.item.name}`).includes(plain(q)));
  const cols: Col<DossierRow>[] = [
    { key: "g", label: "Nhóm", width: 24, get: (r) => r.item.group },
    { key: "c", label: "Mã biểu mẫu", width: 14, get: (r) => (isTtcForm(r.item.id) ? r.item.id : "") },
    { key: "n", label: "Hồ sơ, biểu mẫu", width: 44, get: (r) => r.item.name },
    { key: "w", label: "Khi nào cần", width: 18, get: (r) => NEED_LABEL[r.item.need] },
    { key: "h", label: "Đã có", type: "int", get: (r) => r.have },
    { key: "k", label: "Cần có tới nay", type: "int", get: (r) => r.need },
    { key: "s", label: "Tình trạng", width: 16, get: (r) => DOSSIER_STATE_LABEL[r.state] },
  ];
  const addingRow = d.rows.find((r) => r.item.id === adding);
  const assign = (r: DossierRow) =>
    newTask({
      title: `Bổ sung hồ sơ: ${r.item.name}${isTtcForm(r.item.id) ? ` (${r.item.id})` : ""}`,
      projectId: p.id,
      assigneeId: p.siteManagerId,
      description: r.item.need === "week" || r.item.need === "month" ? `Hiện có ${r.have} trên ${r.need} bản cần có tới ${formatDate(today, true)}. Tải đủ các kỳ còn thiếu lên app.` : "Tải bản đã ký lên mục Hồ sơ của dự án.",
    });
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div>
            <b className="num text-3xl">{d.pct === null ? "–" : `${d.pct}%`}</b>
            <div className="text-xs text-ink-soft">
              {d.ok} trên {d.required} loại cần có tới hôm nay đã đủ
            </div>
          </div>
          <div className="min-w-40 flex-1">
            <ProgressBar value={d.pct ?? 0} thick tone={(d.pct ?? 0) >= 70 ? "green" : "red"} />
          </div>
          <a href={FORM_BOOK} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-text hover:underline">
            Mở bộ biểu mẫu TTC trên Drive
          </a>
        </div>
        <p className="mt-3 text-xs text-ink-soft">App tự nhận tệp theo mã biểu mẫu hoặc từ khóa trong tên tệp, tên việc. Đặt tên có mã là chắc nhất, ví dụ SH_CL-03_015.pdf. Hồ sơ hàng tuần, hàng tháng được đếm theo số bản, chưa soát từng kỳ.</p>
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={show} onChange={setShow} options={[{ value: "all", label: `Tất cả (${d.rows.length})` }, { value: "lack", label: `Còn thiếu (${d.lacking.length})` }]} />
        <SearchBox value={q} onChange={setQ} placeholder="Tìm mã, tên biểu mẫu…" />
        <div className="flex-1" />
        <ExportButton filename={`ho-so-${p.code.toLowerCase()}`} title={`Hồ sơ, biểu mẫu dự án ${p.name}`} note={[`Tính tới ${formatDate(today, true)}`, sample].filter(Boolean).join(". ")} cols={cols} rows={rows} />
      </div>
      {rows.length === 0 && <EmptyState text={show === "lack" ? "Không thiếu loại nào" : "Không tìm thấy hồ sơ phù hợp"} />}
      {DOSSIER_GROUPS.map((g) => {
        const xs = rows.filter((r) => r.item.group === g);
        if (!xs.length) return null;
        return (
          <Card key={g}>
            <CardTitle icon={FolderCheck}>{g}</CardTitle>
            <div className="divide-y divide-line">
              {xs.map((r) => {
                const on = openId === r.item.id;
                const lacking = r.state === "missing" || r.state === "partial";
                return (
                  <div key={r.item.id}>
                    <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60" aria-expanded={on} onClick={() => setOpenId(on ? null : r.item.id)}>
                      <span className="num w-12 shrink-0 text-xs font-bold text-brand-text">{isTtcForm(r.item.id) ? r.item.id : ""}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{r.item.name}</span>
                        <span className="num block text-xs text-ink-soft">
                          {NEED_LABEL[r.item.need]} · {r.need > 1 ? `có ${r.have} trên ${r.need} bản` : `có ${r.have} bản`}
                        </span>
                      </span>
                      <span className={clsx("whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", STATE_STYLE[r.state])}>{DOSSIER_STATE_LABEL[r.state]}</span>
                      <ChevronDown size={15} className={clsx("shrink-0 text-ink-soft transition", on && "rotate-180")} />
                    </button>
                    {on && (
                      <div className="space-y-3 bg-muted/40 px-4 py-3">
                        {r.files.slice(0, 20).map((f) => (
                          <div key={f.key} className="flex items-center gap-2.5 text-sm">
                            <FileIcon link={f.link} />
                            <span className="min-w-0 flex-1">
                              <FileLink link={f.link} className="block truncate font-medium hover:underline" />
                              <span className="block truncate text-xs text-ink-soft">{f.from}</span>
                            </span>
                            <span className="num text-xs text-ink-soft">{formatDate(f.at, true)}</span>
                          </div>
                        ))}
                        {r.files.length > 20 && <p className="text-xs text-ink-soft">Còn {r.files.length - 20} tệp nữa, xem ở mục Tệp & link.</p>}
                        {!r.files.length && <p className="text-xs text-ink-soft">Chưa có tệp nào.</p>}
                        <div className="flex flex-wrap gap-2">
                          {editable && (
                            <Button size="sm" variant="primary" onClick={() => setAdding(r.item.id)}>
                              <Plus size={14} /> Thêm tệp
                            </Button>
                          )}
                          {lacking && can.createTask(me!) && p.status !== "done" && (
                            <Button size="sm" onClick={() => assign(r)}>
                              Giao người bổ sung
                            </Button>
                          )}
                          {editable && (
                            <Button size="sm" variant="ghost" onClick={() => saveProject({ ...p, skipForms: r.state === "skip" ? p.skipForms!.filter((x) => x !== r.item.id) : [...(p.skipForms ?? []), r.item.id] })}>
                              {r.state === "skip" ? "Áp dụng lại" : "Dự án này không cần"}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
      {addingRow && (
        <Modal onClose={() => setAdding(null)} title={addingRow.item.name} footer={<><span className="text-xs text-ink-soft">Thêm hoặc bỏ là lưu ngay</span><Button variant="primary" onClick={() => setAdding(null)}>Xong</Button></>}>
          <FileBox
            links={(p.links ?? []).filter((l) => l.form === addingRow.item.id)}
            editable
            onChange={(links) => saveProject({ ...p, links: [...(p.links ?? []).filter((l) => l.form !== addingRow.item.id), ...links.map((l) => ({ ...l, form: addingRow.item.id }))] })}
          />
        </Modal>
      )}
    </div>
  );
}

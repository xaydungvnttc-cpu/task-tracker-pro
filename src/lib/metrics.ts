import { addDays, addMonths, diffDays, endOfMonth, formatDate, startOfMonth } from "./dates";
import { projectDossier } from "./dossier";
import { formatHours, shortMoney } from "./money";
import { projectHealth, projectPhases, SCHEDULE_LABEL, type ProjectHealth } from "./projects";
import { hoursOf, isOverdue, onTime, timeEntries } from "./tasks";
import { plain } from "./text";
import type { Cost, Project, Task } from "./types";

/**
 * Bộ chỉ số dự án: tự tính từ mốc, việc, chi phí, nghiệm thu, tệp đang có trong app, từ ngày khởi công tới hôm nay.
 * Không có ô nào nhập tay kết quả. Thiếu đầu vào thì ghi rõ thiếu gì, không điền số 0 hay số đoán.
 */

/** Bấm vào chỉ số thì mở phần nào của trang dự án */
export type MetricLink = "tasks" | "late" | "review" | "directive" | "milestones" | "costs" | "hours" | "dossier" | "edit" | { find: string };
export type Tone = "good" | "warn" | "bad" | "none";

export interface Metric {
  key: string;
  group: "Tiến độ" | "Công việc" | "Hợp đồng, tài chính" | "Chất lượng, an toàn" | "Hồ sơ";
  label: string;
  /** Số thô để xuất Excel, so sánh các dự án; null = chưa đủ dữ liệu */
  raw: number | string | null;
  text: string;
  tone: Tone;
  /** Cách tính kèm số thật, hoặc đang thiếu gì */
  how: string;
  link: MetricLink;
  money?: boolean;
}

export const METRIC_GROUPS: Metric["group"][] = ["Tiến độ", "Công việc", "Hợp đồng, tài chính", "Chất lượng, an toàn", "Hồ sơ"];

const num = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const titled = (ts: Task[], re: RegExp) => ts.filter((t) => re.test(plain(t.title)));

/** Dưới mức này thì dự báo theo đà hiện tại chưa có ý nghĩa */
const MIN_PROGRESS = 5;

export interface ProjectMetrics {
  health: ProjectHealth;
  list: Metric[];
  dossier: ReturnType<typeof projectDossier>;
}

/** costs: khoản chi; incomes: các đợt nghiệm thu, thanh toán với Chủ đầu tư */
export function projectMetrics(p: Project, allTasks: Task[], costs: Cost[], incomes: Cost[], today: string): ProjectMetrics {
  const tasks = allTasks.filter((t) => t.projectId === p.id);
  const mineCosts = costs.filter((c) => c.projectId === p.id);
  const mineIn = incomes.filter((c) => c.projectId === p.id);
  const h = projectHealth(p, tasks, today, mineCosts);
  const dossier = projectDossier(p, tasks, [...mineCosts, ...mineIn], today);
  const list: Metric[] = [];
  const add = (group: Metric["group"], key: string, label: string, raw: Metric["raw"], text: string, tone: Tone, how: string, link: MetricLink, money = false) =>
    list.push({ group, key, label, raw, text: raw === null ? "Chưa có" : text, tone: raw === null ? "none" : tone, how, link, money });

  /* Tiến độ */
  const elapsed = p.startDate ? diffDays(today, p.startDate) : null;
  const total = p.startDate && p.endDate ? diffDays(p.endDate, p.startDate) : null;
  const running = elapsed !== null && elapsed > 0 && p.status !== "done";
  const needDates = "Thiếu ngày khởi công hoặc ngày bàn giao, bấm để bổ sung";
  add("Tiến độ", "progress", "Tiến độ thực tế", h.progress, `${h.progress}%`, h.schedule === "late" ? "bad" : "good", `${SCHEDULE_LABEL[h.schedule]}. Tính theo mốc đã xong và việc đã làm của giai đoạn đang chạy`, "tasks");
  add("Tiến độ", "expected", "Cần đạt hôm nay", total ? h.expected : null, `${h.expected}%`, "none", total ? `${Math.max(0, elapsed!)} ngày đã qua trên ${total} ngày hợp đồng` : needDates, total ? "milestones" : "edit");
  const spi = running && total && h.expected > 0 ? h.progress / h.expected : null;
  add("Tiến độ", "spi", "Hiệu quả tiến độ (SPI)", spi, num(spi ?? 0), spi === null ? "none" : spi >= 0.95 ? "good" : spi >= 0.85 ? "warn" : "bad", spi === null ? (total ? "Chỉ tính khi dự án đang thi công" : needDates) : `${h.progress}% chia ${h.expected}%. Từ 1 trở lên là đạt kế hoạch`, "milestones");
  add("Tiến độ", "elapsed", "Đã thi công", elapsed === null ? null : Math.max(0, elapsed), `${Math.max(0, elapsed ?? 0)} ngày`, "none", p.startDate ? `Từ ${formatDate(p.startDate, true)} đến ${formatDate(today, true)}` : needDates, p.startDate ? "milestones" : "edit");
  const left = p.endDate ? diffDays(p.endDate, today) : null;
  add("Tiến độ", "left", "Còn tới ngày bàn giao", p.status === "done" ? null : left, left !== null && left < 0 ? `Quá ${-left} ngày` : `${left} ngày`, left !== null && left < 0 ? "bad" : "none", p.status === "done" ? "Dự án đã bàn giao" : p.endDate ? `Bàn giao theo hợp đồng ${formatDate(p.endDate, true)}` : needDates, p.endDate ? "milestones" : "edit");
  const forecast = running && total && h.progress >= MIN_PROGRESS ? addDays(p.startDate!, Math.round(elapsed / (h.progress / 100))) : null;
  const slip = forecast ? diffDays(forecast, p.endDate!) : 0;
  add("Tiến độ", "forecast", "Dự báo ngày xong", forecast, formatDate(forecast, true), slip > 30 ? "bad" : slip > 7 ? "warn" : "good", forecast ? `Giữ đà hiện tại thì ${slip > 0 ? `chậm ${slip} ngày` : slip < 0 ? `sớm ${-slip} ngày` : "đúng ngày"} so với hợp đồng` : total ? `Chỉ dự báo khi đang thi công và tiến độ từ ${MIN_PROGRESS}%` : needDates, "milestones");
  const msDone = p.milestones.filter((m) => m.actualDate).length;
  const msLate = p.milestones.filter((m) => !m.actualDate && m.plannedDate < today);
  add("Tiến độ", "milestones", "Mốc hợp đồng đã xong", p.milestones.length ? msDone : null, `${msDone}/${p.milestones.length}`, msLate.length ? "bad" : "good", !p.milestones.length ? "Chưa khai mốc nào, bấm để bổ sung" : msLate.length ? `Đang trễ: ${msLate.map((m) => `${m.name} (${diffDays(today, m.plannedDate)} ngày)`).join(", ")}` : "Không có mốc trễ", p.milestones.length ? "milestones" : "edit");

  /* Công việc */
  const done = tasks.filter((t) => t.status === "done");
  const due = done.filter((t) => t.dueDate);
  const good = due.filter(onTime).length;
  const rate = due.length ? Math.round((good / due.length) * 100) : null;
  const review = tasks.filter((t) => t.status === "review").length;
  add("Công việc", "done", "Việc đã xong", h.done, `${h.done}/${h.total}`, "none", `Còn ${h.open} việc đang mở`, "tasks");
  add("Công việc", "ontime", "Xong đúng hạn", rate, `${rate}%`, (rate ?? 0) >= 90 ? "good" : (rate ?? 0) >= 75 ? "warn" : "bad", rate === null ? "Chưa có việc nào xong có hạn chót" : `${good} trên ${due.length} việc đã xong có hạn chót`, "tasks");
  add("Công việc", "overdue", "Việc quá hạn", h.overdue, String(h.overdue), h.overdue ? "bad" : "good", h.overdue ? `Có ${h.overdueImportant} việc quan trọng` : "Không có việc quá hạn", "late");
  add("Công việc", "review", "Chờ duyệt", review, String(review), review ? "warn" : "good", "Người làm đã nộp kết quả, chờ người giao duyệt", "review");
  add("Công việc", "directives", "Chỉ đạo chưa xong", h.directivesOpen, String(h.directivesOpen), tasks.some((t) => t.directive && isOverdue(t, today)) ? "bad" : "none", "Chỉ đạo của Ban Tổng Giám đốc cho dự án này", "directive");
  const hours = sum(tasks.map(hoursOf));
  add("Công việc", "hours", "Giờ làm đã ghi", hours || null, formatHours(hours), "none", hours ? `${timeEntries(tasks).length} lần ghi` : "Chưa ai ghi giờ làm", "hours");

  /* Hợp đồng, tài chính */
  const F = "Hợp đồng, tài chính" as const;
  const accepted = sum(mineIn.map((c) => c.amount));
  const collected = sum(mineIn.map((c) => c.collected ?? 0));
  const hasCost = mineCosts.length > 0;
  const hasIn = mineIn.length > 0;
  const needIn = "Chưa có đợt nghiệm thu, thanh toán nào, bấm để nhập";
  const needCost = "Chưa có khoản chi nào, bấm để nhập";
  add(F, "contract", "Giá trị hợp đồng", p.contractValue || null, shortMoney(p.contractValue ?? 0), "none", p.contractValue ? "Theo hợp đồng với Chủ đầu tư, nhập ở Sửa dự án" : "Chưa nhập, bấm để bổ sung", "edit", true);
  const acceptedPct = p.contractValue ? Math.round((accepted / p.contractValue) * 100) : null;
  add(F, "accepted", "Đã nghiệm thu lũy kế", hasIn ? accepted : null, shortMoney(accepted), "none", hasIn ? `${mineIn.length} đợt${acceptedPct === null ? "" : `, bằng ${acceptedPct}% hợp đồng`}` : needIn, "costs", true);
  add(F, "collected", "Đã thu từ Chủ đầu tư", hasIn ? collected : null, shortMoney(collected), "none", hasIn ? `${accepted ? Math.round((collected / accepted) * 100) : 0}% giá trị đã nghiệm thu` : needIn, "costs", true);
  // Quá 30 ngày kể từ ngày nghiệm thu mà chưa thu đủ
  const oldDebt = mineIn.filter((c) => c.amount > (c.collected ?? 0) && diffDays(today, c.date) > 30);
  const debt = accepted - collected;
  add(F, "debt", "Còn phải thu", hasIn ? debt : null, shortMoney(debt), oldDebt.length ? "warn" : "good", hasIn ? (oldDebt.length ? `${oldDebt.length} đợt chưa thu đủ sau 30 ngày: ${shortMoney(sum(oldDebt.map((c) => c.amount - (c.collected ?? 0))))}, gồm cả tiền giữ lại` : "Không có đợt nào chưa thu đủ sau 30 ngày") : needIn, "costs", true);
  add(F, "budget", "Ngân sách chi phí", p.budget || null, shortMoney(p.budget ?? 0), "none", p.budget ? "Ngân sách thi công, nhập ở Sửa dự án" : "Chưa nhập, bấm để bổ sung", "edit", true);
  add(F, "spent", "Đã chi lũy kế", hasCost ? h.spent : null, shortMoney(h.spent), h.budgetPct !== null && h.budgetPct > 100 ? "bad" : h.budgetPct !== null && h.budgetPct > h.progress + 15 ? "warn" : "good", hasCost ? (h.budgetPct === null ? "Chưa nhập ngân sách nên chưa so được" : `${h.budgetPct}% ngân sách, tiến độ ${h.progress}%`) : needCost, "costs", true);
  const cpi = p.budget && hasCost ? (p.budget * h.progress) / 100 / h.spent : null;
  add(F, "cpi", "Hiệu quả chi phí (CPI)", cpi, num(cpi ?? 0), cpi === null ? "none" : cpi >= 0.95 ? "good" : cpi >= 0.85 ? "warn" : "bad", cpi === null ? "Cần có ngân sách và khoản chi" : `Phần việc đã làm đáng giá ${shortMoney((p.budget! * h.progress) / 100)}, đã chi ${shortMoney(h.spent)}. Từ 1 trở lên là đạt`, "costs", true);
  const eac = hasCost && h.progress >= MIN_PROGRESS ? h.spent / (h.progress / 100) : null;
  add(F, "eac", "Dự báo tổng chi khi xong", eac, shortMoney(eac ?? 0), eac !== null && p.budget ? (eac > p.budget * 1.1 ? "bad" : eac > p.budget ? "warn" : "good") : "none", eac === null ? `Cần có khoản chi và tiến độ từ ${MIN_PROGRESS}%` : p.budget ? `${eac > p.budget ? "Vượt" : "Thấp hơn"} ngân sách ${shortMoney(Math.abs(eac - p.budget))} nếu giữ đà hiện tại` : "Đã chi chia tiến độ", "costs", true);
  const margin = eac !== null && p.contractValue ? p.contractValue - eac : null;
  add(F, "margin", "Lãi gộp dự báo", margin, shortMoney(margin ?? 0), (margin ?? 0) < 0 ? "bad" : "good", margin === null ? "Cần có giá trị hợp đồng và dự báo tổng chi" : `${num(Math.round((margin / p.contractValue!) * 1000) / 10)}% giá trị hợp đồng, bằng hợp đồng trừ dự báo tổng chi`, "costs", true);
  const cash = hasIn || hasCost ? collected - h.spent : null;
  add(F, "cash", "Dòng tiền (thu trừ chi)", cash, shortMoney(cash ?? 0), (cash ?? 0) < 0 ? "warn" : "good", cash === null ? needCost : `Thu ${shortMoney(collected)}, chi ${shortMoney(h.spent)}`, "costs", true);

  /* Chất lượng, an toàn: đếm theo tên việc */
  const Q = "Chất lượng, an toàn" as const;
  const count = (key: string, label: string, re: RegExp, find: string, bad: boolean) => {
    const ts = titled(tasks, re);
    const open = ts.filter((t) => t.status !== "done").length;
    add(Q, key, label, ts.length, bad ? `${open} đang mở` : `${ts.length - open}/${ts.length}`, bad ? (open ? "warn" : "good") : "none", ts.length ? `${ts.length - open} việc đã xong, ${open} việc còn mở, đếm theo tên việc` : "Chưa có việc nào loại này", { find });
  };
  count("acceptance", "Lượt nghiệm thu đã xong", /nghiem thu/, "nghiệm thu", false);
  count("ncr", "Lỗi không phù hợp (NCR)", /\bncr\b/, "NCR", true);
  count("safety", "Lượt kiểm tra, huấn luyện an toàn", /an toan/, "an toàn", false);
  count("incident", "Sự cố, tai nạn", /su co|tai nan/, "sự cố", true);

  /* Hồ sơ */
  add("Hồ sơ", "dossier", "Hồ sơ, biểu mẫu đủ", dossier.pct, `${dossier.pct}%`, (dossier.pct ?? 0) >= 90 ? "good" : (dossier.pct ?? 0) >= 70 ? "warn" : "bad", dossier.pct === null ? "Dự án chưa khởi công" : `${dossier.ok} trên ${dossier.required} loại cần có tới hôm nay`, "dossier");
  const missing = dossier.lacking.filter((r) => r.state === "missing");
  add("Hồ sơ", "missing", "Loại hồ sơ còn thiếu", missing.length, String(missing.length), missing.length ? "bad" : "good", missing.length ? missing.slice(0, 3).map((r) => r.item.name).join(", ") + (missing.length > 3 ? "…" : "") : "Không thiếu loại nào", "dossier");

  return { health: h, list, dossier };
}

export interface MonthRow {
  month: string; // ngày đầu tháng
  label: string;
  expected: number | null;
  progress: number | null;
  done: number;
  onTimeRate: number | null;
  hours: number;
  accepted: number;
  collected: number;
  spent: number;
  spentSum: number;
}

/**
 * Diễn biến từng tháng từ khởi công tới hôm nay.
 * Tiến độ cuối mỗi tháng đã qua = phần của các mốc có ngày xong thực tế tới lúc đó; tháng này lấy đúng tiến độ hiện tại.
 */
export function monthlyRows(p: Project, allTasks: Task[], costs: Cost[], incomes: Cost[], health: ProjectHealth, today: string): MonthRow[] {
  if (!p.startDate || p.startDate > today) return [];
  const tasks = allTasks.filter((t) => t.projectId === p.id);
  const phases = projectPhases(p, tasks, today);
  let prev = p.startDate;
  const weights = phases.map((f) => {
    const w = Math.max(0, diffDays(f.to, prev));
    prev = f.to;
    return { w, at: f.milestone.actualDate };
  });
  const all = sum(weights.map((x) => x.w));
  const days = p.endDate ? Math.max(1, diffDays(p.endDate, p.startDate)) : null;
  const hours = timeEntries(tasks);
  const out: MonthRow[] = [];
  let spentSum = 0;
  for (let m = startOfMonth(p.startDate); m <= today; m = addMonths(m, 1)) {
    const end = endOfMonth(m);
    const current = end >= today;
    const at = current ? today : end;
    const inMonth = (d: string | null | undefined) => !!d && d.slice(0, 7) === m.slice(0, 7) && d.slice(0, 10) <= today;
    const done = tasks.filter((t) => t.status === "done" && inMonth(t.completedAt));
    const due = done.filter((t) => t.dueDate);
    const spent = sum(costs.filter((c) => c.projectId === p.id && inMonth(c.date)).map((c) => c.amount));
    const inc = incomes.filter((c) => c.projectId === p.id);
    spentSum += spent;
    out.push({
      month: m,
      label: `${m.slice(5, 7)}/${m.slice(2, 4)}`,
      expected: days ? Math.max(0, Math.min(100, Math.round((diffDays(at, p.startDate) / days) * 100))) : null,
      progress: current ? health.progress : all ? Math.round((sum(weights.filter((x) => x.at && x.at <= at).map((x) => x.w)) / all) * 100) : null,
      done: done.length,
      onTimeRate: due.length ? Math.round((due.filter(onTime).length / due.length) * 100) : null,
      hours: sum(hours.filter((e) => inMonth(e.date)).map((e) => e.hours)),
      accepted: sum(inc.filter((c) => inMonth(c.date)).map((c) => c.amount)),
      collected: sum(inc.filter((c) => inMonth(c.collectedAt)).map((c) => c.collected ?? 0)),
      spent,
      spentSum,
    });
  }
  return out;
}

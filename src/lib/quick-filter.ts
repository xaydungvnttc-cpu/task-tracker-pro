import { FREQ_LABEL } from "./constants";
import { isDueWithin, isOverdue } from "./tasks";
import type { RecurrenceFreq, Task, TaskStatus } from "./types";

/**
 * Lọc nhanh ở Danh sách việc, mở thẳng từ ô số trên Tổng quan.
 * Ví dụ bấm ô "Quá hạn 3" → Danh sách việc hiện đúng 3 việc quá hạn đó.
 */
export type QuickFilter = "" | "overdue" | "due3" | "due7" | "recurring" | `recurring:${RecurrenceFreq}`;
/** Mở Danh sách việc theo một trạng thái, ví dụ "open:review" = việc chờ duyệt */
export type QuickJump = QuickFilter | `open:${TaskStatus}`;

export const QUICK_FILTERS: { value: QuickFilter; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "overdue", label: "Quá hạn" },
  { value: "due3", label: "Hạn ≤ 3 ngày" },
  { value: "due7", label: "Hạn ≤ 7 ngày" },
  { value: "recurring", label: "Việc định kỳ" },
];

export const FREQ_FILTERS = (Object.keys(FREQ_LABEL) as RecurrenceFreq[]).map((f) => ({ value: `recurring:${f}` as QuickFilter, label: FREQ_LABEL[f] }));

export function matchQuick(t: Task, f: QuickFilter, today: string): boolean {
  if (!f) return true;
  if (f === "overdue") return isOverdue(t, today);
  if (f === "due3") return isDueWithin(t, today, 3);
  if (f === "due7") return isDueWithin(t, today, 7);
  if (f === "recurring") return !!t.recurrence;
  return t.recurrence?.freq === f.slice("recurring:".length);
}

// Bản GitHub Pages định tuyến bằng #, không giữ được ?loc=..., nên chuyển bộ lọc qua sessionStorage
const KEY = "ttc-loc-nhanh";
export const setPendingQuick = (f: QuickJump) => sessionStorage.setItem(KEY, f);
export function takePendingQuick(): QuickJump {
  const f = (sessionStorage.getItem(KEY) ?? "") as QuickJump;
  sessionStorage.removeItem(KEY);
  return f;
}

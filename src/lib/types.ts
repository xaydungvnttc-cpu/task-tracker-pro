export type Role = "owner" | "manager" | "editor" | "member";
export type TaskStatus = "todo" | "in_progress" | "on_hold" | "review" | "done";
export type TimeType = "single" | "multi" | "none";
export type RecurrenceFreq = "daily" | "weekly" | "monthly" | "quarterly";
export type Scope = "all" | "mine" | "team" | "unassigned";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  title?: string;
  color: string; // màu avatar
  zaloChatId?: string; // liên kết Zalo Bot để nhận nhắc việc riêng
  pending?: boolean; // tài khoản mới tự đăng nhập, chờ Quản trị duyệt mới xem được dữ liệu
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface LinkItem {
  label: string;
  url: string; // link thường, hoặc "tep:<mã>" = tệp tải lên lưu trong app
  size?: number; // byte, chỉ có với tệp tải lên
  by?: string; // người thêm
  at?: string; // ISO datetime
  form?: string; // mã hồ sơ, biểu mẫu khi thêm thẳng ở mục Hồ sơ, ví dụ "CL-01"
}

/** Nội dung tệp tải lên, lưu riêng để danh sách việc không phải tải cả tệp */
export interface StoredFile {
  id: string;
  name: string;
  type: string;
  data: string; // data URL (base64)
  ownerId: string;
  createdAt: string;
}

/**
 * Nhật ký của một việc: trao đổi, ghi giờ làm, nộp duyệt, duyệt, trả lại.
 * Ví dụ kind "time", hours 2.5, date "2026-12-26" = làm 2,5 giờ ngày 26/12.
 */
export interface Comment {
  kind?: "time" | "submit" | "approve" | "return";
  hours?: number;
  date?: string; // YYYY-MM-DD, ngày làm
  id: string;
  userId: string;
  text: string;
  createdAt: string; // ISO datetime
}

export interface Recurrence {
  freq: RecurrenceFreq;
  weekdays?: number[]; // 0 = CN ... 6 = T7, dùng cho weekly
}

/** Mốc tiến độ theo hợp đồng, ví dụ "Cất nóc khối A" dự kiến 15/12, thực tế 20/12 → chậm 5 ngày */
export interface Milestone {
  id: string;
  name: string;
  plannedDate: string; // YYYY-MM-DD
  actualDate: string | null;
}

export type ProjectStatus = "active" | "paused" | "done";

export interface Project {
  id: string;
  code: string; // mã ngắn hiện trên thẻ việc, ví dụ "SH"
  name: string;
  client: string; // Chủ đầu tư
  directorId: string | null; // Giám đốc dự án
  siteManagerId: string | null; // Chỉ huy trưởng
  memberIds?: string[]; // thành viên được xem việc của dự án (ngoài GĐDA, CHT)
  startDate: string | null;
  endDate: string | null; // ngày bàn giao theo hợp đồng
  status: ProjectStatus;
  milestones: Milestone[];
  color: string;
  description?: string;
  budget?: number; // ngân sách chi phí (đồng)
  contractValue?: number; // giá trị hợp đồng với Chủ đầu tư (đồng)
  skipForms?: string[]; // mã hồ sơ, biểu mẫu không áp dụng cho dự án này
  links?: LinkItem[]; // tệp, link chung của dự án
}

/**
 * Sổ tiền của dự án. Không có flow = khoản chi, kèm chứng từ.
 * flow "in" = một đợt nghiệm thu, thanh toán với Chủ đầu tư: date, amount là ngày và giá trị nghiệm thu; collected là số đã thu.
 * Để chung một chỗ vì cùng người được xem, cùng quy tắc bảo mật (firestore.rules, mục costs).
 */
export interface Cost {
  flow?: "in";
  collected?: number;
  collectedAt?: string | null;
  id: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  amount: number; // đồng
  receipts: LinkItem[];
  createdBy: string;
  createdAt: string;
}

/** Mẫu dự án: mốc và việc tính theo số ngày kể từ ngày khởi công */
export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  milestones: { name: string; day: number }[];
  tasks: { title: string; department: string; startDay: number; endDay: number; hours?: number; important?: boolean; steps?: string[] }[];
  createdBy?: string;
}

export interface Task {
  id: string;
  title: string;
  /** Dự án của việc; null hoặc thiếu = Khối văn phòng công ty */
  projectId?: string | null;
  /** Chỉ đạo của Chủ tịch, Ban TGĐ: hiện riêng ở Sổ chỉ đạo */
  directive?: boolean;
  description: string;
  assigneeId: string | null;
  watcherIds: string[];
  department: string;
  important: boolean;
  urgent: boolean;
  timeType: TimeType;
  startDate: string | null; // YYYY-MM-DD
  dueDate: string | null; // YYYY-MM-DD
  dueTime?: string | null; // giờ hẹn "HH:MM", ví dụ 09:00 mời TVGS nghiệm thu
  timeReminded?: string | null; // đã nhắc trước 1 giờ cho lần hẹn này (ngày + giờ), tránh nhắc trùng
  status: TaskStatus;
  checklist: ChecklistItem[];
  inputLinks: LinkItem[];
  outputLinks: LinkItem[];
  requireOutput: boolean;
  /** Xong phải có người giao duyệt. Việc cũ không có trường này = không cần duyệt */
  needApproval?: boolean;
  estimateHours?: number | null;
  recurrence: Recurrence | null;
  /** Đã sinh kỳ kế tiếp chưa (chống sinh trùng) */
  recurrenceSpawned: boolean;
  comments: Comment[];
  completedAt: string | null; // ISO datetime
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  taskId?: string;
  read: boolean;
  createdAt: string;
}

export type WebhookType = "lark" | "slack" | "discord" | "custom";

export interface NotificationConfig {
  zalo: { enabled: boolean; mode: "bot" | "webhook" | "oa"; botToken: string; botChatIds: string; webhookUrl: string; oaAccessToken: string; oaUserIds: string };
  telegram: { enabled: boolean; botToken: string; chatId: string };
  email: {
    enabled: boolean;
    provider: "resend" | "smtp";
    from: string;
    to: string;
    resendApiKey: string;
    smtpHost: string;
    smtpPort: string;
    smtpUser: string;
    smtpPass: string;
  };
  webhooks: { id: string; type: WebhookType; url: string; enabled: boolean }[];
  events: { taskAssigned: boolean; mention: boolean; statusChange: boolean; dailyDigest: boolean; weeklyReport: boolean; afternoonCheck: boolean };
  ai: { geminiKey: string }; // Trợ lý AI nhận định buổi sáng (Gemini miễn phí)
}

export type ChannelKey = "zalo" | "telegram" | "email" | "webhooks";

/** Nội dung thông báo trung lập, mỗi kênh tự định dạng lại */
export interface OutgoingMessage {
  title: string;
  sections: { heading?: string; tone?: "red" | "yellow" | "green" | "gray"; lines: string[] }[];
  url?: string;
}

export type NotifyEvent =
  | { type: "taskAssigned"; task: Task; actorName: string; assigneeName: string }
  | { type: "mention"; task: Task; actorName: string; mentionedNames: string[]; text: string }
  | { type: "statusChange"; task: Task; actorName: string; from: TaskStatus; to: TaskStatus };

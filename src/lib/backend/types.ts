import type { AppNotification, Cost, NotificationConfig, Project, ProjectTemplate, StoredFile, Task, User } from "../types";

export interface Snapshot {
  users: User[];
  tasks: Task[];
  projects: Project[];
  notifications: AppNotification[];
  costs: Cost[];
  templates: ProjectTemplate[];
}

/**
 * Lớp lưu trữ. Chỉ đọc/ghi, không chứa nghiệp vụ.
 * Có 2 bản cài đặt cùng giao diện: localStorage (Demo) và Firestore (Production).
 */
export interface DataBackend {
  mode: "demo" | "firebase";
  subscribe(userId: string, cb: (patch: Partial<Snapshot>) => void): () => void;
  /**
   * Chi phí (chỉ của dự án được xem) và mẫu dự án. Tách riêng vì quy tắc bảo mật cũ trên máy chủ chưa có hai mục này:
   * bị từ chối thì gọi onDenied để nhắc Quản trị cập nhật, các phần khác vẫn chạy.
   */
  subscribeExtra(costScope: "all" | string[], cb: (patch: Partial<Snapshot>) => void, onDenied: () => void): () => void;
  saveCost(c: Cost): Promise<void>;
  deleteCost(id: string): Promise<void>;
  saveTemplate(t: ProjectTemplate): Promise<void>;
  deleteTemplate(id: string): Promise<void>;
  saveFile(f: StoredFile): Promise<void>;
  getFile(id: string): Promise<StoredFile | null>;
  saveTask(t: Task): Promise<void>;
  deleteTask(id: string): Promise<void>;
  saveProject(p: Project): Promise<void>;
  deleteProject(id: string): Promise<void>;
  saveUser(u: User): Promise<void>;
  deleteUser(id: string): Promise<void>;
  addNotifications(list: AppNotification[]): Promise<void>;
  markRead(ids: string[]): Promise<void>;
  getIntegrations(): Promise<NotificationConfig | null>;
  saveIntegrations(c: NotificationConfig): Promise<void>;
}

export interface AuthBackend {
  onChange(cb: (u: User | null) => void): () => void;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string, department: string): Promise<void>;
  loginGoogle(): Promise<void>;
  loginDemo(userId: string): Promise<void>;
  logout(): Promise<void>;
  getIdToken(): Promise<string | null>;
}

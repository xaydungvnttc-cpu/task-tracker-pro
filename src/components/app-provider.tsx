"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { auth, data } from "@/lib/backend";
import { todayISO, nowISO } from "@/lib/dates";
import { can } from "@/lib/rbac";
import { STATUS_LABEL } from "@/lib/constants";
import { FILE_PREFIX, prepareFile } from "@/lib/files";
import { approversOf } from "@/lib/reminders";
import { applyProject, visibleProjects, visibleTasks } from "@/lib/projects";
import { STAFF_PREFIX } from "@/lib/import";
import { applyScope, buildNextInstance, findMentions, newId, shouldSpawn } from "@/lib/tasks";
import type { AppNotification, Comment, Cost, LinkItem, NotifyEvent, Project, ProjectTemplate, Scope, Task, TaskStatus, User } from "@/lib/types";

interface Toast {
  id: string;
  text: string;
  tone: "info" | "error" | "success";
}

interface AppState {
  ready: boolean;
  mode: "demo" | "firebase";
  me: User | null;
  users: User[];
  tasks: Task[];
  projects: Project[];
  /** Dự án đang chọn ở thanh trên cùng: "all" = cả công ty, "office" = khối văn phòng, hoặc id dự án */
  projectFilter: string;
  setProjectFilter: (id: string) => void;
  projectById: (id: string | null | undefined) => Project | undefined;
  saveProject: (p: Project) => Promise<boolean>;
  deleteProject: (p: Project) => Promise<boolean>;
  /** Task đã lọc theo phạm vi và dự án đang chọn: mọi màn hình dùng danh sách này */
  scoped: Task[];
  notifications: AppNotification[];
  today: string;
  scope: Scope;
  setScope: (s: Scope) => void;
  userById: (id: string | null | undefined) => User | undefined;
  // Ngăn kéo chi tiết task
  drawer: { taskId: string | null; isNew: boolean; preset?: Partial<Task> } | null;
  openTask: (id: string) => void;
  newTask: (preset?: Partial<Task>) => void;
  closeDrawer: () => void;
  // Nghiệp vụ
  /** quiet: tạo nhiều việc một lượt thì không hiện thông báo từng việc */
  saveTask: (next: Task, quiet?: boolean) => Promise<boolean>;
  setStatus: (t: Task, status: TaskStatus) => Promise<boolean>;
  setPriority: (t: Task, important: boolean, urgent: boolean) => Promise<boolean>;
  /** Việc đang chờ chính mình duyệt */
  reviewQueue: Task[];
  approveTask: (t: Task) => Promise<boolean>;
  returnTask: (t: Task, reason: string) => Promise<boolean>;
  /** Mở hộp duyệt lần lượt; null = đóng */
  reviewIds: string[] | null;
  openReview: (ids: string[] | null) => void;
  logTime: (t: Task, hours: number, date: string, note: string) => Promise<boolean>;
  removeLog: (t: Task, commentId: string) => Promise<void>;
  costs: Cost[];
  /** Các đợt nghiệm thu, thanh toán với Chủ đầu tư. Lưu, xóa bằng saveCost, deleteCost */
  incomes: Cost[];
  saveCost: (c: Cost) => Promise<boolean>;
  deleteCost: (c: Cost) => Promise<void>;
  templates: ProjectTemplate[];
  saveTemplate: (t: ProjectTemplate) => Promise<boolean>;
  deleteTemplate: (t: ProjectTemplate) => Promise<void>;
  /** Tải tệp lên, trả về link để gắn vào việc, dự án, chi phí. Lỗi thì báo và trả null */
  uploadFile: (f: File) => Promise<LinkItem | null>;
  /** Máy chủ còn dùng quy tắc bảo mật cũ: Quản trị cần cập nhật để bật Chi phí, Tệp tải lên */
  rulesOutdated: boolean;
  toggleChecklist: (t: Task, itemId: string) => Promise<void>;
  addComment: (t: Task, text: string) => Promise<void>;
  deleteTask: (t: Task) => Promise<void>;
  saveUser: (u: User) => Promise<void>;
  markRead: (ids: string[]) => Promise<void>;
  toast: (text: string, tone?: Toast["tone"]) => void;
  toasts: Toast[];
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp phải nằm trong AppProvider");
  return v;
}

const SCOPE_KEY = "ttp:scope";
const PROJECT_KEY = "ttp:project";

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authMe, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  // Hồ sơ mới nhất từ danh sách người dùng (ví dụ vừa liên kết Zalo), không dùng bản cũ lúc đăng nhập
  const me = useMemo(() => (authMe ? (users.find((u) => u.id === authMe.id) ?? authMe) : null), [authMe, users]);
  const [allTasks, setTasks] = useState<Task[]>([]);
  const [allProjects, setProjects] = useState<Project[]>([]);
  const [projectFilter, setProjectFilterState] = useState("all");
  const [money, setCosts] = useState<Cost[]>([]);
  // Một sổ trên máy chủ, tách ở đây để mọi phép cộng chi phí không lẫn tiền thu
  const costs = useMemo(() => money.filter((c) => !c.flow), [money]);
  const incomes = useMemo(() => money.filter((c) => c.flow === "in"), [money]);
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [rulesOutdated, setRulesOutdated] = useState(false);
  const [reviewIds, setReviewIds] = useState<string[] | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [scope, setScopeState] = useState<Scope>("all");
  const [drawer, setDrawer] = useState<AppState["drawer"]>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [today, setToday] = useState(todayISO());

  // Qua nửa đêm thì "hôm nay" tự đổi
  useEffect(() => {
    const id = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      const s = localStorage.getItem(SCOPE_KEY) as Scope | null;
      if (s) setScopeState(s);
      const pf = localStorage.getItem(PROJECT_KEY);
      if (pf) setProjectFilterState(pf);
    } catch {
      /* bỏ qua */
    }
  }, []);

  const setScope = useCallback((s: Scope) => {
    setScopeState(s);
    try {
      localStorage.setItem(SCOPE_KEY, s);
    } catch {
      /* bỏ qua */
    }
  }, []);

  const setProjectFilter = useCallback((id: string) => {
    setProjectFilterState(id);
    try {
      localStorage.setItem(PROJECT_KEY, id);
    } catch {
      /* bỏ qua */
    }
  }, []);

  useEffect(
    () =>
      auth.onChange((u) => {
        setMe(u);
        setReady(true);
      }),
    [],
  );

  useEffect(() => {
    if (!me || me.pending) return;
    return data.subscribe(me.id, (p) => {
      if (p.users) setUsers(p.users);
      if (p.tasks) setTasks(p.tasks);
      if (p.projects) setProjects(p.projects);
      if (p.notifications) setNotifications(p.notifications);
    });
  }, [me?.id, me?.pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = newId();
    setToasts((ts) => [...ts, { id, text, tone }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 4000);
  }, []);

  const userById = useCallback((id: string | null | undefined) => users.find((u) => u.id === id), [users]);
  // Mỗi người chỉ thấy dự án mình tham gia (Ban TGĐ thấy tất cả), xem src/lib/projects.ts
  const projects = useMemo(() => visibleProjects(allProjects, me), [allProjects, me]);
  const tasks = useMemo(() => visibleTasks(allTasks, allProjects, me), [allTasks, allProjects, me]);
  const projectById = useCallback((id: string | null | undefined) => (id ? allProjects.find((p) => p.id === id) : undefined), [allProjects]);

  // Chi phí: phòng được xem tất cả thì tải hết, GĐDA và CHT chỉ tải dự án mình
  const costScope = !me || me.pending ? null : can.costs(me) ? "all" : allProjects.filter((p) => can.costs(me, p)).map((p) => p.id).sort().join(",");
  useEffect(() => {
    if (costScope === null) return;
    return data.subscribeExtra(
      costScope === "all" ? "all" : costScope.split(",").filter(Boolean),
      (p) => {
        if (p.costs) setCosts(p.costs);
        if (p.templates) setTemplates(p.templates);
      },
      () => setRulesOutdated(true),
    );
  }, [costScope]);

  /** Chạy một lệnh ghi, lỗi quyền thì nói rõ cách xử lý thay vì hiện mã lỗi tiếng Anh */
  const attempt = useCallback(
    async (label: string, fn: () => Promise<void>) => {
      try {
        await fn();
        return true;
      } catch (e) {
        const denied = (e as { code?: string }).code === "permission-denied";
        toast(denied ? `${label}: máy chủ chưa cho phép. Quản trị cần cập nhật quy tắc bảo mật ở Cài đặt` : `${label} lỗi: ${(e as Error).message}`, "error");
        return false;
      }
    },
    [toast],
  );

  const saveCost = useCallback(
    async (c: Cost) => {
      if (!me || !can.costs(me, allProjects.find((p) => p.id === c.projectId))) return toast("Bạn không có quyền nhập chi phí dự án này", "error"), false;
      return attempt("Lưu chi phí", () => data.saveCost(c));
    },
    [me, allProjects, attempt, toast],
  );
  const deleteCost = useCallback(async (c: Cost) => void (await attempt("Xóa chi phí", () => data.deleteCost(c.id))), [attempt]);
  const saveTemplate = useCallback((t: ProjectTemplate) => attempt("Lưu mẫu", () => data.saveTemplate(t)), [attempt]);
  const deleteTemplate = useCallback(async (t: ProjectTemplate) => void (await attempt("Xóa mẫu", () => data.deleteTemplate(t.id))), [attempt]);
  const uploadFile = useCallback(
    async (f: File): Promise<LinkItem | null> => {
      if (!me) return null;
      const id = newId();
      const at = nowISO();
      let size = 0;
      const ok = await attempt("Tải tệp lên", async () => {
        const p = await prepareFile(f);
        size = p.size;
        await data.saveFile({ id, name: f.name, type: p.type, data: p.data, ownerId: me.id, createdAt: at });
      });
      return ok ? { label: f.name, url: FILE_PREFIX + id, size, by: me.id, at } : null;
    },
    [me, attempt],
  );

  const saveProject = useCallback(
    async (p: Project) => {
      const prev = allProjects.find((x) => x.id === p.id);
      const allowed = !!me && (can.manageProjects(me) || (!!prev && can.editProject(me, prev) && prev.directorId === p.directorId && prev.siteManagerId === p.siteManagerId));
      if (!allowed) {
        toast("Chỉ Quản trị, Quản lý (hoặc GĐDA, CHT với dự án mình, trừ việc đổi GĐDA, CHT) được sửa dự án", "error");
        return false;
      }
      try {
        await data.saveProject(p);
        return true;
      } catch (e) {
        toast("Lưu dự án lỗi: " + (e as Error).message, "error");
        return false;
      }
    },
    [me, toast, allProjects],
  );

  const deleteProject = useCallback(
    async (p: Project) => {
      if (!me || !can.manageProjects(me)) return false;
      const n = allTasks.filter((t) => t.projectId === p.id).length;
      if (n) return toast(`Dự án còn ${n} việc. Muốn ẩn dự án thì đổi trạng thái sang Đã bàn giao`, "error"), false;
      await data.deleteProject(p.id);
      toast("Đã xóa dự án", "success");
      return true;
    },
    [me, tasks, toast],
  );

  /* ---------- Thông báo ---------- */

  /** Gửi ra kênh ngoài qua API. Không chặn giao diện nếu lỗi. */
  const dispatchExternal = useCallback(async (event: NotifyEvent) => {
    try {
      const token = await auth.getIdToken();
      // Bản Demo không có Firestore phía server nên gửi kèm cấu hình đã lưu trên trình duyệt
      const config = data.mode === "demo" ? await data.getIntegrations() : undefined;
      await fetch("/api/notifications/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ event, config }),
      });
    } catch (e) {
      console.warn("Gửi thông báo ngoài thất bại", e);
    }
  }, []);

  const notifyInApp = useCallback(
    async (userIds: (string | null | undefined)[], title: string, body: string, taskId: string) => {
      const ids = Array.from(new Set(userIds.filter((x): x is string => !!x && x !== me?.id)));
      if (!ids.length) return;
      const createdAt = nowISO();
      await data.addNotifications(ids.map((userId) => ({ id: newId(), userId, title, body, taskId, read: false, createdAt })));
    },
    [me?.id],
  );

  /* ---------- Lưu task: toàn bộ quy tắc nghiệp vụ nằm ở đây ---------- */

  const saveTask = useCallback(
    async (next: Task, quiet = false): Promise<boolean> => {
      if (!me) return false;
      const prev = tasks.find((t) => t.id === next.id);
      if (prev ? !can.updateProgress(me, prev, projectById(prev.projectId)) : !can.createTask(me)) {
        toast("Bạn không có quyền thực hiện thao tác này", "error");
        return false;
      }
      // GĐDA, CHT chỉ điều hành việc trong dự án mình, không chuyển việc sang dự án khác
      if (prev && next.projectId !== prev.projectId && !can.assignOthers(me) && !(prev.createdBy === me.id && me.role === "editor")) {
        toast("Chỉ Quản trị hoặc Quản lý được chuyển việc sang dự án khác", "error");
        return false;
      }
      // Mọi việc phải có bằng chứng hoàn thành. Ví dụ: "Nghiệm thu cốt thép sàn 6" cần link biên bản nghiệm thu, ảnh hiện trường
      const finishing = (next.status === "done" || next.status === "review") && prev?.status !== "done" && prev?.status !== "review";
      if (finishing && next.outputLinks.length === 0) {
        toast("Cần thêm ít nhất 1 tệp hoặc link kết quả (biên bản, ảnh, file) trước khi Hoàn thành", "error");
        if (prev) setDrawer({ taskId: prev.id, isNew: false });
        return false;
      }
      const now = nowISO();
      // Việc cần duyệt: người làm bấm Hoàn thành thì việc chuyển sang Chờ duyệt, người giao duyệt mới tính là xong
      let status = next.status;
      const log = (kind: Comment["kind"], text: string): Comment => ({ id: newId(), userId: me.id, kind, text, createdAt: now });
      const logs: Comment[] = [];
      const approver = !!prev && can.approve(me, prev, projectById(prev.projectId));
      if (prev && status === "done" && prev.status !== "done" && prev.needApproval && !approver) status = "review";
      if (prev && prev.status !== status) {
        if (status === "review") logs.push(log("submit", "Đã làm xong, đề nghị duyệt"));
        if (prev.status === "review" && status === "done") logs.push(log("approve", "Đã duyệt"));
        // Người duyệt kéo việc ra khỏi cột Chờ duyệt = trả lại. Đã có lý do (hộp duyệt) thì không ghi thêm
        if (prev.status === "review" && status !== "done" && next.comments.length === prev.comments.length)
          logs.push(log("return", me.id === prev.assigneeId ? "Rút lại để làm tiếp" : "Trả lại để làm tiếp"));
      }
      const t: Task = {
        ...next,
        status,
        comments: [...next.comments, ...logs],
        completedAt: status === "done" ? (prev?.status === "done" ? prev.completedAt : now) : null,
        updatedAt: now,
        createdAt: prev?.createdAt ?? now,
        createdBy: prev?.createdBy ?? me.id,
      };
      try {
        await data.saveTask(t);
      } catch (e) {
        toast("Lưu thất bại: " + (e as Error).message, "error");
        return false;
      }

      const assignee = userById(t.assigneeId);
      if (t.assigneeId && t.assigneeId !== prev?.assigneeId && assignee) {
        await notifyInApp([t.assigneeId], "Bạn được giao việc mới", `${me.name} giao: ${t.title}`, t.id);
        if (t.assigneeId !== me.id) dispatchExternal({ type: "taskAssigned", task: t, actorName: me.name, assigneeName: assignee.name });
      }
      if (prev && prev.status !== t.status) {
        const project = projectById(t.projectId);
        const reason = t.comments[t.comments.length - 1];
        const approvers = t.status === "review" ? approversOf(t, users, project) : [];
        if (t.status === "review") await notifyInApp(approvers, "Có việc chờ bạn duyệt", `${me.name} đã làm xong: ${t.title}`, t.id);
        else if (prev.status === "review" && t.status !== "done") await notifyInApp([t.assigneeId], "Việc bị trả lại", `${me.name}: ${t.title}. ${reason?.kind === "return" ? reason.text : ""}`, t.id);
        await notifyInApp(
          [t.assigneeId, t.createdBy, ...t.watcherIds].filter((id) => !id || !(approvers.includes(id) || (prev.status === "review" && t.status !== "done" && id === t.assigneeId))),
          `Trạng thái: ${STATUS_LABEL[t.status]}`,
          `${me.name} chuyển "${t.title}" sang ${STATUS_LABEL[t.status]}`,
          t.id,
        );
        // Chỉ bắn kênh ngoài cho thay đổi quan trọng
        if (t.status === "done" || t.status === "on_hold")
          dispatchExternal({ type: "statusChange", task: t, actorName: me.name, from: prev.status, to: t.status });
      }
      if (!prev) quiet || toast("Đã tạo việc", "success");
      else if (t.status === "review" && prev.status !== "review") toast("Đã gửi duyệt. Người giao việc sẽ nhận thông báo", "success");
      return true;
    },
    [me, tasks, users, toast, userById, notifyInApp, dispatchExternal, projectById],
  );

  // Việc định kỳ: khi xong hoặc tới kỳ thì sinh kỳ mới (người có quyền cập nhật mới chạy, tránh ghi thừa)
  const spawning = useRef(new Set<string>());
  useEffect(() => {
    if (!me) return;
    for (const t of tasks) {
      if (!shouldSpawn(t, today) || spawning.current.has(t.id) || !can.updateProgress(me, t)) continue;
      const next = buildNextInstance(t, today);
      if (!next) continue;
      spawning.current.add(t.id);
      Promise.all([data.saveTask({ ...t, recurrenceSpawned: true }), data.saveTask(next)]).catch((e) => console.warn("Sinh việc định kỳ lỗi", e));
    }
  }, [tasks, today, me]);

  const setStatus = useCallback((t: Task, status: TaskStatus) => saveTask({ ...t, status }), [saveTask]);

  const reviewQueue = useMemo(() => (me ? tasks.filter((t) => t.status === "review" && can.approve(me, t, projectById(t.projectId))) : []), [me, tasks, projectById]);
  const approveTask = useCallback((t: Task) => saveTask({ ...t, status: "done" }), [saveTask]);
  const returnTask = useCallback(
    (t: Task, reason: string) => saveTask({ ...t, status: "in_progress", comments: [...t.comments, { id: newId(), userId: me!.id, kind: "return", text: reason.trim(), createdAt: nowISO() }] }),
    [saveTask, me],
  );
  const logTime = useCallback(
    (t: Task, hours: number, date: string, note: string) =>
      attempt("Ghi giờ", () => data.saveTask({ ...t, comments: [...t.comments, { id: newId(), userId: me!.id, kind: "time", hours, date, text: note.trim(), createdAt: nowISO() }], updatedAt: nowISO() })),
    [attempt, me],
  );
  const removeLog = useCallback(
    async (t: Task, commentId: string) => void (await attempt("Xóa giờ làm", () => data.saveTask({ ...t, comments: t.comments.filter((c) => c.id !== commentId), updatedAt: nowISO() }))),
    [attempt],
  );

  const setPriority = useCallback(
    (t: Task, important: boolean, urgent: boolean) => {
      if (!me || !can.editTask(me, t, projectById(t.projectId))) {
        toast("Chỉ người có quyền sửa việc mới đổi được độ ưu tiên", "error");
        return Promise.resolve(false);
      }
      return saveTask({ ...t, important, urgent });
    },
    [me, saveTask, toast, projectById],
  );

  const toggleChecklist = useCallback(
    async (t: Task, itemId: string) => {
      await saveTask({ ...t, checklist: t.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) });
    },
    [saveTask],
  );

  const addComment = useCallback(
    async (t: Task, text: string) => {
      if (!me || !text.trim()) return;
      const c = { id: newId(), userId: me.id, text: text.trim(), createdAt: nowISO() };
      await data.saveTask({ ...t, comments: [...t.comments, c], updatedAt: c.createdAt });
      const mentioned = findMentions(c.text, users).filter((u) => u.id !== me.id);
      if (mentioned.length) {
        await notifyInApp(mentioned.map((u) => u.id), "Bạn được nhắc tên", `${me.name}: ${c.text.slice(0, 120)}`, t.id);
        dispatchExternal({ type: "mention", task: t, actorName: me.name, mentionedNames: mentioned.map((u) => u.name), text: c.text });
      }
    },
    [me, users, notifyInApp, dispatchExternal],
  );

  const deleteTask = useCallback(
    async (t: Task) => {
      if (!me || !can.deleteTask(me)) return toast("Chỉ Quản trị hoặc Quản lý được xóa việc", "error");
      await data.deleteTask(t.id);
      setDrawer(null);
      toast("Đã xóa việc", "success");
    },
    [me, toast],
  );

  const saveUser = useCallback(async (u: User) => {
    await data.saveUser(u);
  }, []);

  // Người trong danh sách nhân sự (dán từ Excel) đã đăng nhập bằng đúng email: Quản trị mở app là việc, dự án
  // đang ghi cho hồ sơ chờ "nv-…" tự chuyển sang tài khoản thật, rồi xóa hồ sơ chờ.
  const merging = useRef(new Set<string>());
  useEffect(() => {
    if (me?.role !== "owner") return;
    for (const ph of users.filter((u) => u.id.startsWith(STAFF_PREFIX) && !merging.current.has(u.id))) {
      const real = users.find((u) => !u.id.startsWith(STAFF_PREFIX) && u.email && u.email.toLowerCase() === ph.email.toLowerCase());
      if (!real) continue;
      merging.current.add(ph.id);
      const swap = (id: string | null) => (id === ph.id ? real.id : id);
      (async () => {
        for (const t of allTasks.filter((t) => t.assigneeId === ph.id || t.createdBy === ph.id || t.watcherIds.includes(ph.id)))
          await data.saveTask({ ...t, assigneeId: swap(t.assigneeId), createdBy: swap(t.createdBy)!, watcherIds: t.watcherIds.map((w) => swap(w)!) });
        for (const p of allProjects.filter((p) => p.directorId === ph.id || p.siteManagerId === ph.id || p.memberIds?.includes(ph.id)))
          await data.saveProject({ ...p, directorId: swap(p.directorId), siteManagerId: swap(p.siteManagerId), memberIds: (p.memberIds ?? []).map((m) => swap(m)!) });
        await data.deleteUser(ph.id);
      })().catch((e) => console.warn("Chuyển hồ sơ chờ lỗi", e));
    }
  }, [me?.role, users, allTasks, allProjects]);

  const markRead = useCallback(async (ids: string[]) => {
    if (ids.length) await data.markRead(ids);
  }, []);

  // Dự án đang chọn đã bị xóa thì quay về cả công ty
  const pf = projectFilter === "all" || projectFilter === "office" || projects.some((p) => p.id === projectFilter) ? projectFilter : "all";
  const scoped = useMemo(() => applyProject(applyScope(tasks, scope, me), pf), [tasks, scope, me, pf]);

  const value: AppState = {
    ready,
    mode: data.mode,
    me,
    users,
    tasks,
    projects,
    projectFilter: pf,
    setProjectFilter,
    projectById,
    saveProject,
    deleteProject,
    scoped,
    notifications,
    today,
    scope,
    setScope,
    userById,
    drawer,
    openTask: (id) => setDrawer({ taskId: id, isNew: false }),
    newTask: (preset) => setDrawer({ taskId: null, isNew: true, preset }),
    closeDrawer: () => setDrawer(null),
    saveTask,
    setStatus,
    setPriority,
    reviewQueue,
    approveTask,
    returnTask,
    reviewIds,
    openReview: setReviewIds,
    logTime,
    removeLog,
    costs,
    incomes,
    saveCost,
    deleteCost,
    templates,
    saveTemplate,
    deleteTemplate,
    uploadFile,
    rulesOutdated,
    toggleChecklist,
    addComment,
    deleteTask,
    saveUser,
    markRead,
    toast,
    toasts,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

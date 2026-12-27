"use client";

import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FbUser,
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, setDoc, where, writeBatch } from "firebase/firestore";
import { getFirebase } from "../firebase";
import { AVATAR_COLORS, DEPARTMENTS } from "../constants";
import { SAMPLE_PREFIX, buildOwnerSample } from "../seed";
import { staffId } from "../import";
import type { AppNotification, Cost, NotificationConfig, Project, ProjectTemplate, StoredFile, Task, User } from "../types";
import type { AuthBackend, DataBackend } from "./types";

/**
 * Chế độ Production: Firestore real-time.
 * Cấu trúc: users/{uid}, tasks/{id}, projects/{id}, costs/{id}, templates/{id}, files/{id}, notifications/{id}, settings/integrations, meta/owner
 */

/** Firestore không nhận giá trị undefined */
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export const firestoreData: DataBackend = {
  mode: "firebase",
  subscribe(userId, cb) {
    const { db } = getFirebase();
    const offs = [
      onSnapshot(collection(db, "users"), (s) => cb({ users: s.docs.map((d) => d.data() as User) })),
      onSnapshot(collection(db, "tasks"), (s) => cb({ tasks: s.docs.map((d) => d.data() as Task) })),
      onSnapshot(collection(db, "projects"), (s) => cb({ projects: s.docs.map((d) => d.data() as Project) })),
      onSnapshot(query(collection(db, "notifications"), where("userId", "==", userId)), (s) =>
        cb({
          notifications: s.docs.map((d) => d.data() as AppNotification).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }),
      ),
    ];
    return () => offs.forEach((off) => off());
  },
  subscribeExtra(costScope, cb, onDenied) {
    const { db } = getFirebase();
    const offs = [onSnapshot(collection(db, "templates"), (s) => cb({ templates: s.docs.map((d) => d.data() as ProjectTemplate) }), onDenied)];
    if (costScope === "all") offs.push(onSnapshot(collection(db, "costs"), (s) => cb({ costs: s.docs.map((d) => d.data() as Cost) }), onDenied));
    else {
      // GĐDA, CHT: mỗi dự án mình phụ trách một truy vấn, khớp điều kiện trong firestore.rules
      const byProject = new Map<string, Cost[]>();
      for (const pid of costScope)
        offs.push(
          onSnapshot(
            query(collection(db, "costs"), where("projectId", "==", pid)),
            (s) => {
              byProject.set(pid, s.docs.map((d) => d.data() as Cost));
              cb({ costs: [...byProject.values()].flat() });
            },
            onDenied,
          ),
        );
    }
    return () => offs.forEach((off) => off());
  },
  async saveCost(c) {
    await setDoc(doc(getFirebase().db, "costs", c.id), clean(c));
  },
  async deleteCost(id) {
    await deleteDoc(doc(getFirebase().db, "costs", id));
  },
  async saveTemplate(t) {
    await setDoc(doc(getFirebase().db, "templates", t.id), clean(t));
  },
  async deleteTemplate(id) {
    await deleteDoc(doc(getFirebase().db, "templates", id));
  },
  async saveFile(f) {
    await setDoc(doc(getFirebase().db, "files", f.id), clean(f));
  },
  async getFile(id) {
    const s = await getDoc(doc(getFirebase().db, "files", id));
    return s.exists() ? (s.data() as StoredFile) : null;
  },
  async saveTask(t) {
    await setDoc(doc(getFirebase().db, "tasks", t.id), clean(t));
  },
  async deleteTask(id) {
    await deleteDoc(doc(getFirebase().db, "tasks", id));
  },
  async saveProject(p) {
    await setDoc(doc(getFirebase().db, "projects", p.id), clean(p));
  },
  async deleteProject(id) {
    await deleteDoc(doc(getFirebase().db, "projects", id));
  },
  async saveUser(u) {
    await setDoc(doc(getFirebase().db, "users", u.id), clean(u), { merge: true });
  },
  async deleteUser(id) {
    await deleteDoc(doc(getFirebase().db, "users", id));
  },
  async addNotifications(list) {
    const { db } = getFirebase();
    const b = writeBatch(db);
    list.forEach((n) => b.set(doc(db, "notifications", n.id), clean(n)));
    await b.commit();
  },
  async markRead(ids) {
    const { db } = getFirebase();
    const b = writeBatch(db);
    ids.forEach((id) => b.update(doc(db, "notifications", id), { read: true }));
    await b.commit();
  },
  async getIntegrations() {
    const s = await getDoc(doc(getFirebase().db, "settings", "integrations"));
    return s.exists() ? (s.data() as NotificationConfig) : null;
  },
  async saveIntegrations(c) {
    await setDoc(doc(getFirebase().db, "settings", "integrations"), clean(c));
  },
};

/* ---------------- Dữ liệu mẫu trên dữ liệu thật ---------------- */

/** Mọi bản ghi mẫu có mã bắt đầu bằng "mau-" để xóa gọn một lần (kể cả kỳ định kỳ sinh ra sau: "mau-t5~2026-12-04") */
export { SAMPLE_PREFIX };

/** Ghi lần lượt từng nhóm 20 bản ghi, tránh dồn quá nhiều yêu cầu cùng lúc */
async function inChunks<T>(items: T[], fn: (x: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += 20) await Promise.all(items.slice(i, i + 20).map(fn));
}

/**
 * Nạp bộ việc mẫu ngành xây dựng vào Firestore. Người đứng đầu bộ mẫu (u1) chính là Owner đang đăng nhập,
 * 9 nhân sự còn lại là hồ sơ mẫu (không đăng nhập được), Owner giao lại việc cho người thật khi họ vào.
 */
export async function importSampleData(ownerUid: string, today: string): Promise<number> {
  const { db } = getFirebase();
  const { users, projects, tasks, notifications, costs } = buildOwnerSample(ownerUid, today);
  await inChunks(users, (u) => setDoc(doc(db, "users", u.id), clean(u)));
  await inChunks(projects, (p) => setDoc(doc(db, "projects", p.id), clean(p)));
  await inChunks(tasks, (t) => setDoc(doc(db, "tasks", t.id), clean(t)));
  await inChunks(notifications, (n) => setDoc(doc(db, "notifications", n.id), clean(n)));
  // Quy tắc bảo mật cũ chưa có mục chi phí thì bỏ qua, không chặn phần còn lại
  await inChunks(costs, (c) => setDoc(doc(db, "costs", c.id), clean(c)).catch(() => undefined));
  return tasks.length;
}

/** Báo cáo của trợ lý AI do lịch chạy GitHub ghi vào settings/aiReport (chỉ Owner đọc được) */
export async function loadAiReport(): Promise<{ text: string; createdAt: string } | null> {
  const { db } = getFirebase();
  const snap = await getDoc(doc(db, "settings", "aiReport")).catch(() => null);
  return snap?.exists() ? (snap.data() as { text: string; createdAt: string }) : null;
}

export async function clearSampleData(taskIds: string[], userIds: string[], projectIds: string[], notificationIds: string[] = [], costIds: string[] = []) {
  const { db } = getFirebase();
  await inChunks(taskIds, (x) => deleteDoc(doc(db, "tasks", x)));
  await inChunks(costIds, (x) => deleteDoc(doc(db, "costs", x)));
  await inChunks(projectIds, (x) => deleteDoc(doc(db, "projects", x)));
  await inChunks(userIds, (x) => deleteDoc(doc(db, "users", x)));
  // Thông báo mẫu xóa sau cùng; quy tắc bảo mật cũ chưa cho xóa thì bỏ qua, không chặn việc xóa mẫu
  await inChunks(notificationIds, (x) => deleteDoc(doc(db, "notifications", x)).catch(() => undefined));
}

/**
 * Lần đầu đăng nhập thì tạo hồ sơ. Người đầu tiên của hệ thống thành Owner
 * (ghi kèm meta/owner trong cùng một batch, rules chặn người thứ hai làm vậy).
 */
async function ensureProfile(fb: FbUser, department?: string): Promise<User> {
  const { db } = getFirebase();
  const ref = doc(db, "users", fb.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data() as User;
  const ownerSnap = await getDoc(doc(db, "meta", "owner"));
  const isFirst = !ownerSnap.exists();
  // Quản trị đã khai người này trong danh sách nhân sự (dán từ Excel): nhận luôn vai trò, phòng ban, không phải chờ duyệt.
  // Quản trị mở app lần tới thì việc đang giao cho hồ sơ chờ tự chuyển sang tài khoản thật (app-provider.tsx).
  const listed = !isFirst && fb.email ? await getDoc(doc(db, "users", staffId(fb.email))).catch(() => null) : null;
  if (listed?.exists()) {
    const l = listed.data() as User;
    const user: User = { id: fb.uid, name: l.name, email: (fb.email ?? "").toLowerCase(), role: l.role, department: l.department, title: l.title, color: l.color };
    await setDoc(ref, clean(user));
    return user;
  }
  const user: User = {
    id: fb.uid,
    name: fb.displayName || fb.email?.split("@")[0] || "Thành viên",
    email: fb.email ?? "",
    role: isFirst ? "owner" : "member",
    department: department ?? (isFirst ? DEPARTMENTS[0] : DEPARTMENTS[1]),
    color: AVATAR_COLORS[fb.uid.charCodeAt(0) % AVATAR_COLORS.length],
    // Ai có link cũng đăng nhập Google được, nên người mới phải chờ Quản trị duyệt mới xem được việc của công ty
    ...(isFirst ? {} : { pending: true }),
  };
  const b = writeBatch(db);
  b.set(ref, clean(user));
  if (isFirst) b.set(doc(db, "meta", "owner"), { uid: fb.uid });
  await b.commit();
  return user;
}

let pendingDepartment: string | undefined;

const viMessage = (e: unknown): Error => {
  const code = (e as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "Email hoặc mật khẩu không đúng",
    "auth/email-already-in-use": "Email này đã được đăng ký",
    "auth/weak-password": "Mật khẩu cần ít nhất 6 ký tự",
    "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập Google",
    "auth/too-many-requests": "Thử sai quá nhiều lần, vui lòng đợi ít phút",
  };
  return new Error(map[code] ?? (e as Error)?.message ?? "Có lỗi xảy ra");
};

export const firebaseAuth: AuthBackend = {
  onChange(cb) {
    const { auth, db } = getFirebase();
    let offProfile: (() => void) | null = null;
    const offAuth = onAuthStateChanged(auth, async (fb) => {
      offProfile?.();
      offProfile = null;
      if (!fb) return cb(null);
      try {
        await ensureProfile(fb, pendingDepartment);
        pendingDepartment = undefined;
        // Theo dõi hồ sơ để đổi quyền có hiệu lực ngay
        offProfile = onSnapshot(doc(db, "users", fb.uid), (s) => cb(s.exists() ? (s.data() as User) : null));
      } catch (e) {
        console.error(e);
        cb(null);
      }
    });
    return () => {
      offProfile?.();
      offAuth();
    };
  },
  async login(email, password) {
    try {
      await signInWithEmailAndPassword(getFirebase().auth, email, password);
    } catch (e) {
      throw viMessage(e);
    }
  },
  async register(name, email, password, department) {
    try {
      pendingDepartment = department;
      const cred = await createUserWithEmailAndPassword(getFirebase().auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      // onAuthStateChanged có thể chạy trước updateProfile, cập nhật lại tên cho chắc
      const ref = doc(getFirebase().db, "users", cred.user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) await setDoc(ref, { ...snap.data(), name }, { merge: true });
    } catch (e) {
      throw viMessage(e);
    }
  },
  async loginGoogle() {
    try {
      await signInWithPopup(getFirebase().auth, new GoogleAuthProvider());
    } catch (e) {
      throw viMessage(e);
    }
  },
  async loginDemo() {
    throw new Error("Bản Production đã tắt đăng nhập Demo");
  },
  async logout() {
    await signOut(getFirebase().auth);
  },
  async getIdToken() {
    return (await getFirebase().auth.currentUser?.getIdToken()) ?? null;
  },
};

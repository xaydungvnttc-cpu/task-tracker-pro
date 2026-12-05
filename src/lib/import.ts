import { AVATAR_COLORS, DEPARTMENTS } from "./constants";
import type { Project, Role, User } from "./types";

/**
 * Nhập nhân sự và dự án thật bằng cách dán bảng từ Excel (copy vùng ô, dán vào ô nhập). Không cần file, không cần thư viện.
 *
 * Ví dụ bảng nhân sự (dòng tiêu đề có hay không đều được):
 *   Họ tên         | Email             | Phòng ban          | Chức danh        | Vai trò
 *   Trần Văn Hùng  | hung@ttc.vn       | Kỹ thuật thi công  | Kỹ sư giám sát   | Thành viên
 *
 * Nhân sự nhập vào là hồ sơ chờ (mã "nv-…"), giao việc được ngay. Khi người đó đăng nhập bằng đúng email này,
 * app tự nhận vai trò, phòng ban đã khai và chuyển toàn bộ việc sang tài khoản thật.
 */

export const STAFF_PREFIX = "nv-";

/** Mã hồ sơ chờ suy ra từ email, firestore.rules tính lại đúng như vậy để cho người đó tự nhận hồ sơ */
export const staffId = (email: string) => STAFF_PREFIX + email.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");

const ROLE_WORDS: Record<string, Role> = { "quản trị": "owner", "quản lý": "manager", "điều phối": "editor", "thành viên": "member" };

export interface ImportResult<T> {
  rows: T[];
  errors: string[];
}

function rowsOf(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((l) => l.split("\t").map((c) => c.trim()))
    .filter((r) => r.some(Boolean));
}

const isHeader = (r: string[]) => /họ tên|tên dự án|^mã/i.test(r[0] ?? "") || /email/i.test(r[1] ?? "");

/** dd/mm/yyyy hoặc yyyy-mm-dd → yyyy-mm-dd */
function toISO(s: string): string | null {
  if (!s) return null;
  const a = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const b = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const parts = a ? [a[1], a[2], a[3]] : b ? [b[3], b[2], b[1]] : null;
  return parts ? `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}` : null;
}

export function parseStaff(text: string, existing: User[]): ImportResult<User> {
  const errors: string[] = [];
  const rows: User[] = [];
  rowsOf(text).forEach((r, i) => {
    if (i === 0 && isHeader(r)) return;
    const [name, email, department, title, roleText] = r;
    const line = `Dòng ${i + 1}`;
    if (!name) return errors.push(`${line}: thiếu họ tên`);
    if (!/^\S+@\S+\.\S+$/.test(email ?? "")) return errors.push(`${line} (${name}): email không hợp lệ`);
    const role = ROLE_WORDS[(roleText ?? "thành viên").toLowerCase()] ?? "member";
    if (role === "owner") return errors.push(`${line} (${name}): vai trò Quản trị chỉ cấp sau khi người đó đăng nhập`);
    if (existing.some((u) => u.email.toLowerCase() === email.toLowerCase() && !u.id.startsWith(STAFF_PREFIX))) return errors.push(`${line} (${name}): email đã có tài khoản`);
    rows.push({
      id: staffId(email),
      name,
      email: email.toLowerCase(),
      department: department || DEPARTMENTS[1],
      title: title || undefined,
      role,
      color: AVATAR_COLORS[(existing.length + rows.length) % AVATAR_COLORS.length],
    });
  });
  return { rows, errors };
}

/**
 * Bảng dự án: Mã | Tên dự án | Chủ đầu tư | Ngày khởi công | Ngày bàn giao | GĐDA (họ tên hoặc email) | Chỉ huy trưởng
 * Ví dụ: PN | Nhà xưởng KCN Phố Nối B | Công ty TNHH Cơ khí Hưng Yên | 01/03/2026 | 10/02/2027 | Phan Quốc Khánh | Lý Thanh Tâm
 */
export function parseProjects(text: string, users: User[], existing: Project[]): ImportResult<Project> {
  const errors: string[] = [];
  const rows: Project[] = [];
  const find = (s: string) => (s ? users.find((u) => u.name.toLowerCase() === s.toLowerCase() || u.email.toLowerCase() === s.toLowerCase()) : undefined);
  rowsOf(text).forEach((r, i) => {
    if (i === 0 && isHeader(r)) return;
    const [code, name, client, start, end, director, site] = r;
    const line = `Dòng ${i + 1}`;
    if (!code || !name) return errors.push(`${line}: cần cả mã và tên dự án`);
    const c = code.toUpperCase().slice(0, 6);
    if (existing.some((p) => p.code === c && !p.id.startsWith("mau-")) || rows.some((p) => p.code === c)) return errors.push(`${line}: mã ${c} đã dùng`);
    const d = find(director);
    const s = find(site);
    if (director && !d) errors.push(`${line} (${c}): không tìm thấy GĐDA "${director}", nhập nhân sự trước`);
    if (site && !s) errors.push(`${line} (${c}): không tìm thấy CHT "${site}", nhập nhân sự trước`);
    rows.push({
      id: "da-" + c.toLowerCase(),
      code: c,
      name,
      client: client ?? "",
      startDate: toISO(start ?? ""),
      endDate: toISO(end ?? ""),
      directorId: d?.id ?? null,
      siteManagerId: s?.id ?? null,
      memberIds: [],
      status: "active",
      milestones: [],
      color: AVATAR_COLORS[(existing.length + rows.length) % AVATAR_COLORS.length],
    });
  });
  return { rows, errors };
}

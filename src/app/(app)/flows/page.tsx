"use client";

import clsx from "clsx";
import { ArrowDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, CardTitle, PageHeader } from "@/components/ui";
import { RULES } from "@/lib/reminders";

/**
 * Lưu đồ quy trình: mỗi quy trình là một chuỗi bước từ trên xuống, ai làm bước nào tô một màu.
 * Số ngày nhắc, leo thang lấy thẳng từ RULES (reminders.ts) để lưu đồ luôn khớp với cách app chạy thật.
 */
type Who = "giao" | "lam" | "app" | "zalo" | "quanly" | "tgd";
type Node =
  | { kind: "step"; who: Who; text: string; note?: string }
  | { kind: "ask"; text: string; yes: string; no: string; yesLabel?: string; noLabel?: string }
  | { kind: "end"; text: string };
type Flow = { id: string; title: string; desc: string; example: string; nodes: Node[]; href?: string };

const WHO: Record<Who, { label: string; cls: string }> = {
  giao: { label: "Người giao việc", cls: "border-violet-500/40 bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300" },
  lam: { label: "Người làm", cls: "border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  app: { label: "App tự động", cls: "border-slate-400/40 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  zalo: { label: "Bot Zalo", cls: "border-sky-500/40 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300" },
  quanly: { label: "Quản lý phòng", cls: "border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  tgd: { label: "Ban TGĐ", cls: "border-red-500/40 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};

const FLOWS: Flow[] = [
  {
    id: "giao-viec",
    title: "1. Giao việc đến hoàn thành",
    desc: "Đường đi của một việc từ lúc giao tới lúc có kết quả.",
    example: "Giao Chỉ huy trưởng \"Nghiệm thu cốt thép sàn tầng 5\", hạn 12/12, tiêu chí: có biên bản ký TVGS.",
    href: "/tasks",
    nodes: [
      { kind: "step", who: "giao", text: "Bấm + Giao việc, điền đủ 4 thông tin: tên việc, người làm, hạn chót, tiêu chí hoàn thành", note: "Thiếu một mục thì nút Tạo việc bị khóa" },
      { kind: "step", who: "app", text: "Báo người làm: chuông trong app ngay, tin Zalo riêng (và email nếu đã bật) chậm nhất khoảng 15 phút" },
      { kind: "step", who: "lam", text: "Mở việc, chuyển sang Đang làm, tick từng bước khi xong" },
      { kind: "ask", text: "Có vướng mắc không?", yes: "Bình luận gọi @tên người cần hỗ trợ, hoặc chuyển Tạm dừng; người giao nhận chuông", no: "Làm tiếp tới khi xong" },
      { kind: "step", who: "lam", text: "Chụp ảnh, tải tệp hoặc dán link kết quả rồi chọn Hoàn thành", note: "Không có bằng chứng thì không cho Hoàn thành" },
      { kind: "step", who: "app", text: "Việc sang cột Chờ duyệt, báo người giao việc", note: "Đúng hạn hay trễ tính theo ngày nộp, sếp duyệt chậm không làm người làm bị trễ" },
      { kind: "ask", text: "Người giao xem kết quả, đạt không?", yesLabel: "Đạt", noLabel: "Chưa đạt", yes: "Bấm Duyệt, việc hoàn thành", no: "Bấm Trả lại kèm góp ý, người làm sửa rồi nộp lại" },
      { kind: "step", who: "app", text: "Báo người giao và người theo dõi; việc tính vào KPI đúng hạn hoặc trễ hạn" },
      { kind: "end", text: "Việc đóng, lưu lại toàn bộ lịch sử trao đổi và kết quả" },
    ],
  },
  {
    id: "nhac-viec",
    title: "2. Nhắc việc tự động trong ngày",
    desc: "Không ai phải đi hỏi từng người: app tự nhắc theo giờ.",
    example: "Việc hẹn 09:00 \"Mời TVGS nghiệm thu\" → khoảng 8:00 người làm nhận tin Zalo.",
    nodes: [
      { kind: "step", who: "app", text: "8:00 sáng: bản tin việc hôm nay gửi nhóm Ban điều hành, mỗi người nhận riêng việc của mình; Trợ lý AI gợi ý việc nên chỉ đạo" },
      { kind: "step", who: "app", text: "8:00 sáng: việc định kỳ (hằng ngày, tuần, tháng, quý) tự sinh kỳ mới khi kỳ cũ xong hoặc tới kỳ" },
      { kind: "step", who: "zalo", text: "Trước giờ hẹn khoảng 1 tiếng: nhắn riêng người làm", note: "Chỉ việc có điền Giờ hẹn" },
      { kind: "step", who: "app", text: "16:00 (Thứ Hai đến Thứ Bảy): kiểm tra chiều, việc hạn hôm nay chưa xong" },
      { kind: "step", who: "app", text: "20:00 Chủ nhật: tổng kết tuần, xong bao nhiêu, đúng hạn bao nhiêu %, tồn đọng, kế hoạch tuần mới" },
      { kind: "end", text: "Ban TGĐ nắm tình hình qua Zalo, không cần mở app" },
    ],
  },
  {
    id: "tre-han",
    title: "3. Việc sắp hạn và trễ hạn",
    desc: "Việc trễ được đẩy dần lên cấp cao hơn để không bị chìm.",
    example: `Việc hạn 25/11 chưa xong: 22/11 nhắc người làm; ${25 + RULES.escalateManager}/11 báo trưởng phòng; ${25 + RULES.escalateOwner}/11 báo Ban TGĐ.`,
    href: "/portfolio",
    nodes: [
      { kind: "step", who: "app", text: `Còn ${RULES.remindBefore.filter((d) => d > 0).join(" ngày, ")} ngày và đúng ngày hạn: nhắc người làm` },
      { kind: "ask", text: "Đến hạn đã xong chưa?", yes: "Kết thúc, tính đúng hạn", no: "Việc chuyển đỏ, nhắc lại người làm mỗi sáng" },
      { kind: "step", who: "quanly", text: `Trễ từ ${RULES.escalateManager} ngày: báo quản lý phòng để đôn đốc` },
      { kind: "step", who: "tgd", text: `Trễ từ ${RULES.escalateOwner} ngày: báo Ban TGĐ để chỉ đạo xử lý` },
      { kind: "step", who: "app", text: `Việc tạo quá ${RULES.unassignedDays} ngày chưa có người nhận, hoặc Đang làm mà ${RULES.staleDays} ngày không ai cập nhật: hiện ở Cảnh báo sớm` },
      { kind: "end", text: "Ban TGĐ bấm Giao việc ngay trên cảnh báo để ra chỉ đạo" },
    ],
  },
  {
    id: "zalo",
    title: "4. Làm việc qua bot Zalo",
    desc: "Ở công trường không cần mở app, nhắn bot là đủ.",
    example: "Chỉ huy trưởng nhắn \"Gấp: SH thiếu thép D16 sàn tầng 6\" → thành việc Khẩn cấp ở dự án Sông Hồng, hạn ngày mai.",
    href: "/settings",
    nodes: [
      { kind: "step", who: "lam", text: "Lần đầu: nhắn bot LK và 6 ký tự mã tài khoản (xem ở Cài đặt) để liên kết" },
      { kind: "ask", text: "Tin nhắn bắt đầu bằng gì?", yesLabel: "Việc: hoặc Gấp:", noLabel: "Câu hỏi", yes: "\"Việc:\" thành việc hạn 3 ngày, \"Gấp:\" thành việc Khẩn cấp hạn 1 ngày", no: "Trợ lý AI trả lời, ví dụ \"Phố Nối đang trễ việc gì?\"" },
      { kind: "step", who: "lam", text: "Gửi ảnh hiện trường kèm #mã việc 5 ký tự", note: "Ảnh tự gắn vào việc làm link kết quả" },
      { kind: "step", who: "zalo", text: "Trả lời xác nhận khoảng 1 phút sau" },
      { kind: "end", text: "Mọi thứ nằm trong app, Ban TGĐ xem được ngay" },
    ],
  },
  {
    id: "tai-khoan",
    title: "5. Người mới vào app",
    desc: "Ai cũng đăng nhập được, nhưng chỉ xem dữ liệu khi được duyệt.",
    example: "Kỹ sư mới đăng nhập bằng Gmail → Quản trị duyệt, chọn vai Thành viên, gắn vào dự án Phố Nối.",
    href: "/members",
    nodes: [
      { kind: "step", who: "lam", text: "Mở link app, đăng nhập bằng tài khoản Google" },
      { kind: "ask", text: "Email đã có trong danh sách nhân sự nhập từ Excel?", yes: "Tự nhận đúng vai trò, phòng ban và việc đã giao sẵn", no: "Tài khoản ở trạng thái chờ duyệt, chưa xem được gì" },
      { kind: "step", who: "tgd", text: "Quản trị vào Thành viên, duyệt và chọn vai: Quản trị, Quản lý, Điều phối hoặc Thành viên" },
      { kind: "step", who: "quanly", text: "Gắn người vào dự án (GĐDA, Chỉ huy trưởng, thành viên) ở trang Dự án" },
      { kind: "end", text: "Người mới xem trang Hướng dẫn tự mở lần đầu, rồi liên kết Zalo" },
    ],
  },
  {
    id: "chi-dao",
    title: "6. Chỉ đạo của Ban TGĐ",
    desc: "Lời chỉ đạo không bị quên sau cuộc họp.",
    example: "Sau giao ban, TGĐ ghi \"Bù tiến độ sàn tầng 7 Sông Hồng, tăng ca 2 tuần\" giao GĐDA, hạn 20/12.",
    href: "/directives",
    nodes: [
      { kind: "step", who: "tgd", text: "Tạo việc, bật \"Chỉ đạo của Ban TGĐ\", giao người và hạn" },
      { kind: "step", who: "app", text: "Việc nằm trong Sổ chỉ đạo, báo người nhận như mọi việc khác" },
      { kind: "step", who: "lam", text: "Báo kết quả bằng link, cập nhật các bước" },
      { kind: "ask", text: "Đúng hạn có kết quả?", yes: "Đóng chỉ đạo", no: "Đi theo lưu đồ 3: nhắc, leo thang lên Ban TGĐ" },
      { kind: "end", text: "Sổ chỉ đạo cho thấy chỉ đạo nào đã xong, chỉ đạo nào đang trễ" },
    ],
  },
];

export default function FlowsPage() {
  const [id, setId] = useState(FLOWS[0].id);
  const flow = FLOWS.find((f) => f.id === id)!;
  return (
    <>
      <PageHeader title="Lưu đồ quy trình" desc="Đọc để hiểu app chạy thế nào: ai làm bước nào, app tự làm gì. Mỗi màu là một người hoặc bộ phận." />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {FLOWS.map((f) => (
          <button
            key={f.id}
            onClick={() => setId(f.id)}
            className={clsx("rounded-full border px-3 py-1 text-xs font-medium", f.id === id ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink-soft hover:text-ink")}
          >
            {f.title}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle action={flow.href && <Link href={flow.href} className="text-xs font-medium text-brand-text hover:underline">Mở trang liên quan</Link>}>{flow.title}</CardTitle>
          <div className="p-4">
            <p className="mb-4 text-sm text-ink-soft">{flow.desc}</p>
            <ol className="mx-auto flex max-w-xl flex-col items-stretch">
              {flow.nodes.map((n, i) => (
                <li key={i} className="flex flex-col items-center">
                  {i > 0 && <ArrowDown size={18} className="my-1 text-ink-soft" />}
                  <FlowNode n={n} />
                </li>
              ))}
            </ol>
          </div>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardTitle>Ví dụ thực tế</CardTitle>
            <p className="p-4 text-sm">{flow.example}</p>
          </Card>
          <Card>
            <CardTitle>Chú thích màu</CardTitle>
            <div className="flex flex-wrap gap-2 p-4">
              {Object.values(WHO).map((w) => (
                <span key={w.label} className={clsx("rounded-md border px-2 py-1 text-xs font-medium", w.cls)}>
                  {w.label}
                </span>
              ))}
              <span className="rounded-md border border-dashed border-amber-500 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Câu hỏi rẽ nhánh</span>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function FlowNode({ n }: { n: Node }) {
  if (n.kind === "end")
    return <div className="w-full rounded-full bg-steel-900 px-4 py-2.5 text-center text-sm font-medium text-white dark:bg-slate-700">{n.text}</div>;
  if (n.kind === "ask")
    return (
      <div className="w-full rounded-xl border-2 border-dashed border-amber-500 bg-amber-50/60 p-3 dark:bg-amber-950/20">
        <div className="text-center text-sm font-semibold">◆ {n.text}</div>
        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-surface p-2">
            <b className="text-emerald-600">{n.yesLabel ?? "Có"}:</b> {n.yes}
          </div>
          <div className="rounded-lg bg-surface p-2">
            <b className="text-red-600">{n.noLabel ?? "Không"}:</b> {n.no}
          </div>
        </div>
      </div>
    );
  const w = WHO[n.who];
  return (
    <div className={clsx("w-full rounded-xl border border-l-4 p-3", w.cls)}>
      <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{w.label}</div>
      <div className="mt-0.5 text-sm text-ink">{n.text}</div>
      {n.note && <div className="mt-1 text-xs text-ink-soft">{n.note}</div>}
    </div>
  );
}

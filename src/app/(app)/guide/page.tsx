"use client";

import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/app-provider";
import { Card, CardTitle, PageHeader, Segmented } from "@/components/ui";
import { ROLE_DESC, ROLE_LABEL } from "@/lib/constants";
import type { Role } from "@/lib/types";

/**
 * Hướng dẫn dùng app theo vai trò. Lần đầu đăng nhập app tự mở trang này (xem layout.tsx).
 * Mỗi bước có một ví dụ ngành xây dựng để người mới làm theo được ngay.
 */
type Step = { title: string; how: string; example?: string; href?: string };

const COMMON: Step[] = [
  { title: "Mở Việc của tôi mỗi sáng", how: "Việc chia sẵn: quá hạn, hôm nay, 7 ngày tới. Làm từ trên xuống.", href: "/today" },
  { title: "Liên kết Zalo để nhận nhắc việc", how: "Nhắn bot Zalo TTC: LK và 6 ký tự đầu mã tài khoản (Quản trị cung cấp). Bot báo ngay khi bạn được giao việc, nhắc 8:00, 16:00 và trước giờ hẹn 1 tiếng." },
  { title: "Xem Lưu đồ quy trình khi chưa rõ", how: "Sáu lưu đồ bằng hình: giao việc, nhắc việc, trễ hạn, bot Zalo, người mới, chỉ đạo. Mỗi màu là một người hoặc bộ phận.", href: "/flows" },
  { title: "Tìm nhanh mọi thứ", how: "Bấm ô tìm ở đầu trang (máy tính bấm Ctrl K), gõ không dấu cũng ra việc, dự án, tệp, người.", example: "nghiem thu cot thep" },
  { title: "Hỏi nhanh qua Zalo", how: "Nhắn bot câu hỏi, khoảng 1 phút sau có trả lời.", example: "Phố Nối đang trễ những việc gì?" },
];

const BY_ROLE: Record<Role, Step[]> = {
  member: [
    { title: "Cập nhật trạng thái việc được giao", how: "Bấm vào việc, đổi Trạng thái sang Đang làm khi bắt đầu, tick từng bước đã làm.", href: "/today" },
    { title: "Hoàn thành phải có bằng chứng", how: "Chụp ảnh, tải tệp hoặc dán link vào mục Kết quả bàn giao rồi chọn Hoàn thành. Việc sang Chờ duyệt cho người giao xem.", example: "Ảnh nghiệm thu cốt thép sàn tầng 5, chụp thẳng bằng điện thoại" },
    { title: "Ghi giờ làm cuối ngày", how: "Trong ô việc bấm Ghi giờ, hoặc vào trang Giờ làm.", example: "2,5 giờ, kiểm tra cốt thép cùng TVGS", href: "/hours" },
    { title: "Gửi ảnh hiện trường qua Zalo", how: "Chụp ảnh gửi bot kèm mã việc 5 ký tự (hiện trong ô việc), ảnh tự gắn vào việc.", example: "#K7Q2M đã đổ xong bê tông móng M3" },
    { title: "Vướng thì bình luận ngay", how: "Gõ @tên để gọi đúng người, ghi rõ vướng gì và cần ai giúp.", example: "@Trần Thị Bình thép D16 chưa về, đề nghị điều chuyển từ kho Phố Nối" },
  ],
  editor: [
    { title: "Tạo việc đủ 4 thông tin", how: "Tên việc, người thực hiện, hạn chót, tiêu chí hoàn thành. Thiếu một mục thì nút Tạo việc bị khóa.", example: "Nghiệm thu cốt thép sàn tầng 5 khối A, Phạm Minh Dũng, hạn 12/12, có biên bản ký TVGS" },
    { title: "Dùng quy trình mẫu TTC", how: "Trong ô việc, chọn Chèn quy trình mẫu TTC để có sẵn các bước chuẩn." },
    { title: "Nếu là GĐDA hoặc Chỉ huy trưởng", how: "Bạn giao và sửa mọi việc của dự án mình, sửa mốc tiến độ và thành viên dự án ở trang Dự án.", href: "/projects" },
    { title: "Mở trang dự án để điều hành", how: "Mỗi dự án có 4 cách xem việc: Danh sách, Bảng, Lịch, Gantt; kèm tệp, giờ làm, chi phí và thành viên.", href: "/projects" },
    { title: "Theo dõi tiến độ", how: "Bảng tiến độ để kéo việc giữa các cột, Ma trận ưu tiên để xem việc quan trọng và khẩn cấp.", href: "/kanban" },
  ],
  manager: [
    { title: "Giao việc, chọn đúng người", how: "Phòng ban tự điền theo người được giao. Đánh dấu Quan trọng, Khẩn cấp để việc lên đầu.", example: "Lập hồ sơ thanh toán đợt 3, Võ Thị Hà, Quan trọng" },
    { title: "Duyệt việc đã nộp", how: "Bấm nút Chờ duyệt màu vàng ở đầu trang: xem kết quả, Duyệt hoặc Trả lại kèm góp ý, xong tự sang việc kế tiếp.", example: "Trả lại: biên bản thiếu chữ ký TVGS" },
    { title: "Nhập chi phí kèm chứng từ", how: "Trang Chi phí: nội dung, số tiền, nhóm, ảnh hóa đơn. App so với ngân sách và tiến độ.", href: "/costs" },
    { title: "Nhập nghiệm thu, thanh toán với Chủ đầu tư", how: "Cuối trang Chi phí, bấm Thêm đợt: giá trị nghiệm thu, số đã thu. App tự tính còn phải thu, dòng tiền, lãi gộp dự báo.", example: "Đợt 3, nghiệm thu 12 tỷ, đã thu 10,8 tỷ", href: "/costs" },
    { title: "Xem Chỉ số và Hồ sơ từng dự án", how: "Trong trang dự án: mục Chỉ số tự tính từ ngày khởi công, bấm số nào mở số liệu gốc của số đó. Mục Hồ sơ, biểu mẫu chỉ ra loại còn thiếu, bấm Giao người bổ sung.", href: "/projects" },
    { title: "Tạo dự án từ mẫu", how: "Mẫu & lặp lại: chọn mẫu, đặt ngày khởi công, app tạo sẵn mốc và việc.", href: "/templates" },
    { title: "Xem Điều hành công ty mỗi sáng", how: "Đèn đỏ, vàng từng dự án, cảnh báo sớm kèm phương án, bấm Giao việc là tạo ngay chỉ đạo.", href: "/portfolio" },
    { title: "Cân đối tải việc", how: "Ai quá tải thì bấm Giao lại theo đề xuất. Phòng thiếu người thì báo Ban TGĐ.", href: "/portfolio" },
    { title: "Quản lý dự án và mốc hợp đồng", how: "Trang Dự án: thêm dự án, GĐDA, CHT, thành viên, các mốc. Mốc trễ làm đèn đổi màu.", href: "/projects" },
  ],
  owner: [
    { title: "Duyệt người mới", how: "Người mới đăng nhập hiện Chờ duyệt ở trang Thành viên. Bấm Duyệt, chọn phòng ban và vai trò.", href: "/members" },
    { title: "Ghi chỉ đạo", how: "Sổ chỉ đạo, Ghi chỉ đạo mới: ai nhận, hạn khi nào. Chỉ đạo quá hạn hiện ở Điều hành công ty.", href: "/directives" },
    { title: "Xem Điều hành công ty và KPI", how: "Đèn dự án, cảnh báo sớm, cân đối tải việc, KPI theo người, phòng, dự án; xuất Excel.", href: "/portfolio" },
    { title: "In báo cáo họp giao ban", how: "Trang Báo cáo có 8 báo cáo: tiến độ, chỉ số dự án, hồ sơ, hiệu suất, đúng hạn, khối lượng việc, giờ làm, ngân sách. Bấm In hoặc Xuất Excel.", href: "/reports" },
    { title: "Nhập dữ liệu thật", how: "Cài đặt tích hợp, mục Nhập dữ liệu thật từ Excel: dán bảng dự án, nhân sự từ Excel; xóa dữ liệu mẫu khi đã nhập xong.", href: "/settings" },
  ],
};

export default function GuidePage() {
  const { me } = useApp();
  const [role, setRole] = useState<Role>(me!.role);
  const steps = [...BY_ROLE[role], ...COMMON];
  return (
    <>
      <PageHeader title="Hướng dẫn sử dụng" desc="Làm theo từng bước dưới đây. Mỗi vai trò thấy và làm được những việc khác nhau." />
      <div className="mb-4 overflow-x-auto">
        <Segmented value={role} onChange={setRole} options={(["owner", "manager", "editor", "member"] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] + (r === me!.role ? " (bạn)" : "") }))} />
      </div>
      <Card>
        <CardTitle>
          {ROLE_LABEL[role]}: {ROLE_DESC[role]}
        </CardTitle>
        <ol className="divide-y divide-line">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 px-4 py-3">
              <span className={clsx("flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold", i < BY_ROLE[role].length ? "bg-brand-600 text-white" : "bg-muted text-ink-soft")}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">
                  {s.href ? (
                    <Link href={s.href} className="hover:text-brand-text hover:underline">
                      {s.title}
                    </Link>
                  ) : (
                    s.title
                  )}
                </div>
                <div className="text-sm text-ink-soft">{s.how}</div>
                {s.example && <div className="mt-1 rounded bg-muted px-2 py-1 text-xs">Ví dụ: {s.example}</div>}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

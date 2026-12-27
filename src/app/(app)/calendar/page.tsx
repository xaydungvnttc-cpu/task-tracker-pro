"use client";

import { Download, Link2 } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/components/app-provider";
import { CalendarBoard } from "@/components/calendar-board";
import { Button, PageHeader } from "@/components/ui";
import { IS_STATIC_DEMO } from "@/lib/constants";
import { buildICS } from "@/lib/ics";

export default function CalendarPage() {
  const { scoped, today } = useApp();
  const dated = scoped.filter((t) => t.dueDate);

  const exportIcs = () => {
    const blob = new Blob([buildICS(dated.filter((t) => t.status !== "done"), IS_STATIC_DEMO ? "" : window.location.origin)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lich-viec-ttc-${today}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        title="Lịch biểu"
        desc="Thanh ngang thể hiện việc kéo dài nhiều ngày, từ ngày bắt đầu tới hạn chót."
        actions={
          <>
            {/* Tải file lịch chạy ngay trên trình duyệt nên bản GitHub Pages cũng dùng được */}
            <Button size="sm" onClick={exportIcs} title="Tải file lịch các việc đang lọc, rồi vào Google Calendar > Cài đặt > Nhập để đưa lên điện thoại">
              <Download size={14} /> Tải lịch cho Google Calendar
            </Button>
            {!IS_STATIC_DEMO && (
              <Link href="/settings#calendar">
                <Button size="sm">
                  <Link2 size={14} /> Đồng bộ Google Calendar
                </Button>
              </Link>
            )}
          </>
        }
      />
      <CalendarBoard tasks={scoped} />
    </>
  );
}

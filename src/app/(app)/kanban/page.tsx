"use client";

import { useApp } from "@/components/app-provider";
import { StatusBoard } from "@/components/status-board";
import { PageHeader } from "@/components/ui";

export default function KanbanPage() {
  const { scoped } = useApp();
  return (
    <>
      <PageHeader title="Bảng tiến độ" desc="Kéo thẻ sang cột khác để đổi trạng thái. Trên điện thoại: giữ thẻ một nhịp rồi kéo." />
      <StatusBoard tasks={scoped} />
    </>
  );
}

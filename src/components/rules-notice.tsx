"use client";

import { ClipboardCheck, ClipboardCopy, ExternalLink, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./ui";

const RULES_URL = "https://raw.githubusercontent.com/xaydungvnttc-cpu/task-tracker-pro/main/firestore.rules";
const CONSOLE_URL = `https://console.firebase.google.com/project/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "_"}/firestore/rules`;

/** Chỉ Quản trị thấy, tự ẩn khi máy chủ đã nhận quy tắc mới (tải lại trang) */
export function RulesNotice() {
  const [rules, setRules] = useState("");
  const [copied, setCopied] = useState(false);
  // Tải sẵn để lúc bấm là chép được ngay (iPhone chỉ cho chép ngay trong lần bấm)
  useEffect(() => {
    fetch(RULES_URL)
      .then((r) => (r.ok ? r.text() : ""))
      .then(setRules)
      .catch(() => undefined);
  }, []);
  const copy = () => navigator.clipboard.writeText(rules).then(() => setCopied(true), () => undefined);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
      <ShieldAlert size={22} className="shrink-0" />
      <div className="min-w-56 flex-1">
        <b>Còn một bước để bật Chi phí, Tệp tải lên và Mẫu dự án.</b>
        <div className="text-xs">1. Bấm Chép quy tắc. 2. Bấm Mở Firebase, chọn hết nội dung cũ, dán đè. 3. Bấm Publish rồi tải lại trang này.</div>
      </div>
      <Button size="sm" className="h-9" disabled={!rules} onClick={copy}>
        {copied ? <ClipboardCheck size={15} /> : <ClipboardCopy size={15} />} {copied ? "Đã chép" : "1. Chép quy tắc"}
      </Button>
      <a href={CONSOLE_URL} target="_blank" rel="noreferrer">
        <Button size="sm" variant="primary" className="h-9">
          <ExternalLink size={15} /> 2. Mở Firebase
        </Button>
      </a>
    </div>
  );
}

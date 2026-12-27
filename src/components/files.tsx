"use client";

import clsx from "clsx";
import { Download, File, FileImage, FileSpreadsheet, FileText, Link2, Loader2, Trash2, UploadCloud, X } from "lucide-react";
import { useEffect, useState, type DragEvent } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./app-provider";
import { Button, Textarea } from "./ui";
import { data } from "@/lib/backend";
import { FILE_PREFIX, MAX_FILE_KB, formatSize, isStored, kindOf, safeUrl, type FileKind } from "@/lib/files";
import type { LinkItem, StoredFile } from "@/lib/types";

const ICON: Record<FileKind, [typeof File, string]> = {
  excel: [FileSpreadsheet, "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"],
  word: [FileText, "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"],
  pdf: [FileText, "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"],
  image: [FileImage, "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300"],
  link: [Link2, "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"],
};

export function FileIcon({ link }: { link: LinkItem }) {
  const [Icon, cls] = ICON[kindOf(link)];
  return (
    <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-lg", cls)}>
      <Icon size={16} />
    </span>
  );
}

/** Mở tệp tải lên trong app, hoặc mở link ở thẻ mới. Dùng chung cho mọi nơi hiện tệp */
export function FileLink({ link, className }: { link: LinkItem; className?: string }) {
  const [view, setView] = useState(false);
  const text = link.label || link.url;
  if (isStored(link))
    return (
      <>
        <button type="button" className={clsx("text-left", className)} onClick={(e) => (e.stopPropagation(), setView(true))}>
          {text}
        </button>
        {view && <FileViewer link={link} onClose={() => setView(false)} />}
      </>
    );
  const href = safeUrl(link.url);
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className={className}>
      {text}
    </a>
  ) : (
    <span className={className}>{text}</span>
  );
}

function FileViewer({ link, onClose }: { link: LinkItem; onClose: () => void }) {
  const [file, setFile] = useState<StoredFile | null | "error">(null);
  useEffect(() => {
    data
      .getFile(link.url.slice(FILE_PREFIX.length))
      .then((f) => setFile(f ?? "error"))
      .catch(() => setFile("error"));
  }, [link.url]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/85 p-3" onClick={(e) => (e.stopPropagation(), onClose())} role="dialog" aria-label={link.label}>
      <div className="flex items-center gap-2 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{link.label}</span>
        {file && file !== "error" && (
          <a href={file.data} download={file.name} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-xs font-medium hover:bg-white/25">
            <Download size={14} /> Tải về
          </a>
        )}
        <button className="rounded-lg bg-white/15 p-2 hover:bg-white/25" onClick={onClose} aria-label="Đóng">
          <X size={16} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2 text-sm text-white">
        {file === null && <Loader2 className="animate-spin" />}
        {file === "error" && "Không mở được tệp. Tệp có thể đã bị xóa."}
        {file && file !== "error" && (file.type.startsWith("image/") ? <img src={file.data} alt={file.name} className="max-h-full max-w-full rounded-lg object-contain" /> : <span>Bấm Tải về để mở {file.name}</span>)}
      </div>
    </div>,
    document.body,
  );
}

/** Danh sách tệp kèm ô thêm: kéo thả hoặc chọn nhiều tệp một lần, dán nhiều link mỗi dòng một link */
export function FileBox({ links, editable, onChange }: { links: LinkItem[]; editable: boolean; onChange: (l: LinkItem[]) => void }) {
  const { uploadFile, me } = useApp();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [text, setText] = useState("");

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const added: LinkItem[] = [];
    for (const f of Array.from(files)) {
      const l = await uploadFile(f);
      if (l) added.push(l);
    }
    setBusy(false);
    if (added.length) onChange([...links, ...added]);
  };
  const addLinks = () => {
    const found = text
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        // "Biên bản nghiệm thu https://..." → tên + link; chỉ có link thì lấy tên miền làm tên
        const url = l.match(/\S+$/)![0];
        const name = l.slice(0, -url.length).replace(/[:\-|]\s*$/, "").trim();
        return { label: name || url.replace(/^https?:\/\//, "").split("/")[0], url: safeUrl(url) ?? "", by: me!.id, at: new Date().toISOString() };
      })
      .filter((l) => l.url);
    if (!found.length) return;
    onChange([...links, ...found]);
    setText("");
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void upload(e.dataTransfer.files);
  };

  return (
    <div className="space-y-2">
      {links.map((l, i) => (
        <div key={i} className="flex items-center gap-2.5 rounded-xl bg-muted/70 p-1.5 pr-2">
          <FileIcon link={l} />
          <div className="min-w-0 flex-1">
            <FileLink link={l} className="block w-full truncate text-sm font-medium text-ink hover:text-brand-text hover:underline" />
            <div className="text-[11px] text-ink-soft">{formatSize(l.size)}</div>
          </div>
          {editable && (
            <button type="button" className="rounded-lg p-1.5 text-ink-soft hover:text-red-600" onClick={() => onChange(links.filter((_, j) => j !== i))} aria-label={`Bỏ ${l.label}`}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ))}
      {!links.length && !editable && <p className="text-xs text-ink-soft">Chưa có</p>}
      {editable && (
        <>
          <label
            onDragOver={(e) => (e.preventDefault(), setOver(true))}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={clsx("flex cursor-pointer flex-col items-center gap-0.5 rounded-xl border border-dashed px-3 py-3 text-center transition", over ? "border-brand-500 bg-brand-50 dark:bg-brand-700/20" : "border-line hover:border-brand-500")}
          >
            {busy ? <Loader2 size={18} className="animate-spin text-brand-text" /> : <UploadCloud size={18} className="text-brand-text" />}
            <span className="text-xs font-semibold text-ink">{busy ? "Đang tải lên…" : "Chụp ảnh, chọn nhiều tệp hoặc kéo thả vào đây"}</span>
            <span className="text-[11px] text-ink-soft">Ảnh tự thu nhỏ. Tệp khác tối đa {MAX_FILE_KB} KB, nặng hơn thì dán link Drive</span>
            <input type="file" multiple className="sr-only" disabled={busy} onChange={(e) => (upload(e.target.files), (e.target.value = ""))} />
          </label>
          <div className="flex gap-2">
            <Textarea rows={1} className="min-h-10 flex-1" placeholder="Dán link, mỗi dòng 1 link. Ví dụ: Biên bản https://..." value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="button" disabled={!text.trim()} onClick={addLinks}>
              <Link2 size={14} /> Thêm link
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

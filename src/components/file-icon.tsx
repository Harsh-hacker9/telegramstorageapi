import {
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileText,
  FileVideo,
  File as FileIconBase,
  FileSpreadsheet,
} from "lucide-react";
import { cn, fileKind } from "@/lib/utils";

const MAP = {
  image: { icon: FileImage, className: "bg-violet-500/10 text-violet-500" },
  video: { icon: FileVideo, className: "bg-rose-500/10 text-rose-500" },
  audio: { icon: FileAudio, className: "bg-amber-500/10 text-amber-500" },
  pdf: { icon: FileText, className: "bg-red-500/10 text-red-500" },
  archive: { icon: FileArchive, className: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400" },
  code: { icon: FileCode2, className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  document: { icon: FileSpreadsheet, className: "bg-blue-500/10 text-blue-500" },
  other: { icon: FileIconBase, className: "bg-muted text-muted-foreground" },
} as const;

export function FileTypeIcon({ mime, name, className }: { mime?: string | null; name?: string; className?: string }) {
  const kind = fileKind(mime, name);
  const entry = MAP[kind];
  const Icon = entry.icon;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", entry.className, className)}>
      <Icon className="size-4" />
    </span>
  );
}

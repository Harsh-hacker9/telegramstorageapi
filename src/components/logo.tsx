import Link from "next/link";
import { Send } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/", name = "TeleStore" }: { className?: string; href?: string; name?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <span className="relative grid size-9 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-primary via-indigo-500 to-violet-500 text-white shadow-sm">
        <Send className="size-4 -translate-x-px" strokeWidth={2.4} />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-foreground">
        {name}
        <span className="ml-1 font-normal text-muted-foreground">Cloud</span>
      </span>
    </Link>
  );
}

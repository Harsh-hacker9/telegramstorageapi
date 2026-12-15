"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/storage", label: "Storage" },
  { href: "/admin/api", label: "API" },
  { href: "/admin/security", label: "Security" },
  { href: "/admin/settings", label: "Platform settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <div className="scrollbar-thin flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}

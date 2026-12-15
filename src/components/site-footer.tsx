import Link from "next/link";
import { Logo } from "@/components/logo";

const GROUPS = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/api-docs", label: "API reference" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/guide", label: "Setup guide" },
      { href: "/docs", label: "Documentation" },
      { href: "/docs#telegram", label: "Telegram setup" },
      { href: "/docs#security", label: "Security model" },
      { href: "/docs#faq", label: "FAQ" },
    ],
  },
];

export function SiteFooter({ siteName = "TeleStore" }: { siteName?: string }) {
  return (
    <footer className="border-t border-border bg-muted/30">
      <div className="container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo name={siteName} />
          <p className="max-w-xs text-sm text-muted-foreground">
            Private cloud storage on top of your own Telegram channel, with a developer API for every account.
          </p>
        </div>
        {GROUPS.map((group) => (
          <div key={group.title}>
            <p className="label-caps mb-3">{group.title}</p>
            <ul className="space-y-2">
              {group.links.map((link) => (
                <li key={link.href + link.label}>
                  <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="label-caps mb-3">Legal</p>
          <p className="text-sm text-muted-foreground">
            You own your Telegram channel and bot. We store only metadata and an encrypted token.
          </p>
        </div>
      </div>
      <div className="border-t border-border/70">
        <div className="container flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} {siteName} Cloud. All rights reserved.</p>
          <p>Not affiliated with Telegram Messenger LLP.</p>
        </div>
      </div>
    </footer>
  );
}

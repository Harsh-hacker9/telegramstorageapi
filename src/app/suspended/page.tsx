import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SuspendedPage() {
  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold">Account suspended</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Access to this account is paused by a platform administrator. Your files stay in your Telegram channel,
          but uploads, downloads and API calls are blocked until the suspension is lifted.
        </p>
        <Button asChild className="mt-6" variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}

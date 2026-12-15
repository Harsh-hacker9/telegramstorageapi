import { Wrench } from "lucide-react";

export default function MaintenancePage() {
  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <Wrench className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold">We're doing maintenance</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The platform is temporarily in maintenance mode. Your files stay safe in your Telegram channel — please
          check back shortly.
        </p>
      </div>
    </div>
  );
}

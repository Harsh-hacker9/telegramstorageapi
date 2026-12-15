import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PLANS = [
  {
    name: "Starter",
    price: "Free",
    note: "For trying the platform",
    quota: "5 GB estimated quota",
    features: ["1 Telegram connection", "2 storage projects", "3 API keys", "60 API calls / minute", "14-day analytics"],
    cta: "Start free",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$0",
    note: "Quota tier assigned by the admin",
    quota: "50 GB estimated quota",
    features: ["3 Telegram connections", "10 storage projects", "20 API keys", "240 API calls / minute", "90-day analytics", "Share links with expiry"],
    cta: "Create account",
    highlighted: true,
  },
  {
    name: "Business",
    price: "Custom",
    note: "For teams and higher volume",
    quota: "200 GB+ estimated quota",
    features: ["Unlimited connections", "Unlimited projects", "Unlimited keys", "Custom rate limits", "Full analytics history", "Priority support"],
    cta: "Talk to us",
    highlighted: false,
  },
];

const COMPARE = [
  ["Telegram connections", "1", "3", "Custom"],
  ["Storage projects", "2", "10", "Unlimited"],
  ["Active API keys", "3", "20", "Unlimited"],
  ["Rate limit", "60/min", "240/min", "Custom"],
  ["Chunked uploads", "yes", "yes", "yes"],
  ["Share links", "yes", "yes", "yes"],
  ["Audit visibility", "own", "own", "platform"],
];

export default function PricingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="container py-16 text-center sm:py-20">
          <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">Pricing</Badge>
          <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Tiers for quotas, not for storage bills
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            Files live in your own Telegram channel, so we don't resell gigabytes. Plans differ in quota
            estimates, connections, projects and API limits. An administrator assigns your tier.
          </p>
        </section>

        <section className="container pb-16">
          <div className="grid gap-5 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-2xl border p-6 ${
                  plan.highlighted ? "border-primary/40 bg-primary/[0.03] shadow-lift" : "border-border bg-card shadow-soft"
                }`}
              >
                {plan.highlighted ? (
                  <Badge className="absolute -top-3 left-6">Recommended</Badge>
                ) : null}
                <p className="text-sm font-semibold text-muted-foreground">{plan.name}</p>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.note}</span>
                </div>
                <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-sm">{plan.quota}</p>
                <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 text-emerald-500" />
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-6" variant={plan.highlighted ? "default" : "outline"}>
                  <Link href={plan.name === "Business" ? "/docs#faq" : "/register"}>{plan.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Quotas are platform estimates enforced by this app. Telegram's own size limits still apply.
          </p>
        </section>

        <section className="border-t border-border bg-card/40 py-16">
          <div className="container max-w-4xl">
            <h2 className="text-2xl font-semibold tracking-tight">Compare plans</h2>
            <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left">
                    <th className="px-5 py-3 font-medium text-muted-foreground">Feature</th>
                    <th className="px-5 py-3 font-medium">Starter</th>
                    <th className="px-5 py-3 font-medium">Pro</th>
                    <th className="px-5 py-3 font-medium">Business</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map((row) => (
                    <tr key={row[0]} className="border-b border-border/70 last:border-0">
                      <td className="px-5 py-3 text-muted-foreground">{row[0]}</td>
                      {row.slice(1).map((value, index) => (
                        <td key={index} className="px-5 py-3">
                          {value === "yes" ? (
                            <Check className="size-4 text-emerald-500" />
                          ) : value === "no" ? (
                            <Minus className="size-4 text-muted-foreground" />
                          ) : (
                            value
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

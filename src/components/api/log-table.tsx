"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, relativeTime } from "@/lib/utils";
import type { ApiLogRow } from "@/lib/types";

export function LogTable({ logs }: { logs: ApiLogRow[] }) {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");

  const filtered = logs.filter((log) => {
    if (status === "2xx" && !(log.status_code >= 200 && log.status_code < 300)) return false;
    if (status === "4xx" && !(log.status_code >= 400 && log.status_code < 500)) return false;
    if (status === "5xx" && log.status_code < 500) return false;
    if (query && !`${log.method} ${log.path}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by method or path…"
            className="pl-9"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All responses</SelectItem>
            <SelectItem value="2xx">2xx success</SelectItem>
            <SelectItem value="4xx">4xx client errors</SelectItem>
            <SelectItem value="5xx">5xx server errors</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={logs.length ? "No matching requests" : "No API requests yet"}
          description={logs.length ? "Adjust the filters to see more results." : "Calls made with your API keys appear here."}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Request</th>
                  <th className="px-4 py-2.5 font-semibold">Duration</th>
                  <th className="hidden px-4 py-2.5 font-semibold sm:table-cell">IP</th>
                  <th className="px-4 py-2.5 font-semibold">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <Badge variant={log.status_code < 400 ? "success" : log.status_code < 500 ? "warning" : "destructive"}>
                        {log.status_code}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-xs">{log.method}</span>{" "}
                      <span className="text-xs text-muted-foreground">{log.path}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{log.duration_ms} ms</td>
                    <td className="hidden px-4 py-2.5 font-mono text-xs text-muted-foreground sm:table-cell">{log.ip}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">
                      <span title={formatDate(log.created_at)}>{relativeTime(log.created_at)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

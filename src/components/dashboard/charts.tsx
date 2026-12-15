"use client";

import * as React from "react";
import { shortDay } from "@/lib/utils";

type Point = { day: string; uploads: number; api_calls?: number };

export function ActivityChart({ data, height = 190 }: { data: Point[]; height?: number }) {
  const points = data.length ? data : [];
  const width = 640;
  const padding = { top: 12, right: 8, bottom: 22, left: 8 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const max = Math.max(1, ...points.map((p) => Math.max(p.uploads, p.api_calls ?? 0)));

  const coords = points.map((point, index) => {
    const x = padding.left + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
    const y = padding.top + innerH - (point.uploads / max) * innerH;
    return { x, y, point };
  });

  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const area =
    coords.length > 0
      ? `${line} L${coords[coords.length - 1].x.toFixed(1)},${(padding.top + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padding.top + innerH).toFixed(1)} Z`
      : "";

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Upload activity">
        <defs>
          <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.28" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <line
            key={ratio}
            x1={padding.left}
            x2={width - padding.right}
            y1={padding.top + innerH * (1 - ratio)}
            y2={padding.top + innerH * (1 - ratio)}
            stroke="hsl(var(--border))"
            strokeDasharray="3 4"
          />
        ))}

        {area ? <path d={area} fill="url(#activityFill)" /> : null}
        {line ? (
          <path d={line} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.2" strokeLinecap="round" />
        ) : null}

        {coords.map((c) => (
          <circle key={c.point.day} cx={c.x} cy={c.y} r="2.6" fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="1.8">
            <title>{`${shortDay(c.point.day)}: ${c.point.uploads} uploads`}</title>
          </circle>
        ))}

        {coords
          .filter((_, index) => index % Math.ceil(coords.length / 6) === 0 || index === coords.length - 1)
          .map((c) => (
            <text
              key={`label-${c.point.day}`}
              x={c.x}
              y={height - 6}
              textAnchor="middle"
              className="fill-muted-foreground"
              style={{ fontSize: 10 }}
            >
              {shortDay(c.point.day)}
            </text>
          ))}
      </svg>
    </div>
  );
}

const COLORS = ["#6366f1", "#8b5cf6", "#06b6d4", "#22c55e", "#f59e0b", "#ef4444", "#94a3b8"];

export function TypeDonut({ data }: { data: { type: string; bytes: number; files: number }[] }) {
  const total = data.reduce((sum, item) => sum + item.bytes, 0);
  const sorted = [...data].sort((a, b) => b.bytes - a.bytes).slice(0, 6);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-[120px] shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="13" />
          {total > 0 &&
            sorted.map((item, index) => {
              const fraction = item.bytes / total;
              const dash = fraction * circumference;
              const circle = (
                <circle
                  key={item.type}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={COLORS[index % COLORS.length]}
                  strokeWidth="13"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += dash;
              return circle;
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-lg font-semibold leading-none">{sorted.length}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">types</p>
          </div>
        </div>
      </div>

      <ul className="w-full space-y-2">
        {sorted.length === 0 ? (
          <li className="text-sm text-muted-foreground">No files uploaded yet.</li>
        ) : (
          sorted.map((item, index) => (
            <li key={item.type} className="flex items-center gap-2 text-sm">
              <span className="size-2.5 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
              <span className="flex-1 capitalize text-muted-foreground">{item.type}</span>
              <span className="font-medium">{sorted.length ? Math.round((item.bytes / Math.max(total, 1)) * 100) : 0}%</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

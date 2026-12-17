"use client";

import { Box, Grid3X3, RotateCcw } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Day } from "@/lib/github";
import type { createCity } from "./contribution-city";

export function ActivityViews({
  days,
  heading,
  children,
}: {
  days: Day[];
  heading: ReactNode;
  children: ReactNode;
}) {
  const [view, setView] = useState<"Static" | "3D">("Static");
  const [failed, setFailed] = useState(false);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>{heading}</div>
        <div
          role="group"
          aria-label="Activity view"
          className="inline-flex rounded-[0.3125rem] border border-border p-1 shadow-xs"
        >
          {(["Static", "3D"] as const).map((name) => {
            const Icon = name === "Static" ? Grid3X3 : Box;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={view === name}
                onClick={() => {
                  setFailed(false);
                  setView(name);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[0.1875rem] px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <Icon aria-hidden className="size-4" />
                {name}
              </button>
            );
          })}
        </div>
      </div>
      {failed && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          3D is unavailable. Showing the contribution grid instead.
        </p>
      )}
      {view === "Static" ? (
        <div>{children}</div>
      ) : (
        <City
          days={days}
          onError={() => {
            setFailed(true);
            setView("Static");
          }}
        />
      )}
    </>
  );
}

const date = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function City({ days, onError }: { days: Day[]; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const reportError = useEffectEvent(onError);
  const city = useRef<ReturnType<typeof createCity> | null>(null);
  const [range, setRange] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = canvas.current!;
    let cancelled = false;
    import("./contribution-city")
      .then(({ createCity }) => {
        if (cancelled) return;
        city.current = createCity(element, marker.current!, days, setSelected);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) reportError();
      });
    return () => {
      cancelled = true;
      city.current?.dispose();
      city.current = null;
    };
  }, [days]);

  const start = range === null ? 0 : Math.max(0, days.length - range);
  const peak = days
    .slice(start)
    .reduce((best, day) => (day.count > best.count ? day : best));
  const day = selected === null ? peak : days[selected];
  const label = `${date.format(new Date(day.date))} · ${day.count.toLocaleString("en")} contribution${day.count === 1 ? "" : "s"}`;

  return (
    <figure>
      <div className="relative">
        {!ready && (
          <p
            role="status"
            className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"
          >
            Building city…
          </p>
        )}
        <canvas
          ref={canvas}
          role="slider"
          aria-label="Daily contributions. Use arrow keys to explore days."
          aria-valuemin={1}
          aria-valuemax={days.length - start}
          aria-valuenow={days.indexOf(day) - start + 1}
          aria-valuetext={label}
          tabIndex={0}
          className="block h-[clamp(15rem,28vw,23rem)] w-full cursor-grab touch-pan-y rounded-sm active:cursor-grabbing"
        />
        <span
          ref={marker}
          aria-hidden
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center opacity-0"
        >
          <span className="rounded-sm bg-foreground px-1.5 py-0.5 font-mono text-xs font-semibold text-background shadow-sm">
            {day.count}
          </span>
          <span className="h-3 w-px bg-foreground" />
        </span>
        <button
          type="button"
          aria-label="Reset city view"
          title="Reset city view"
          onClick={() => city.current?.reset()}
          className="absolute top-0 right-0 grid size-8 place-items-center rounded-sm border border-border bg-card text-muted-foreground hover:text-foreground"
        >
          <RotateCcw aria-hidden className="size-3.5" />
        </button>
      </div>
      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="space-y-1">
          <p className="font-medium text-foreground tabular-nums">
            {selected === null && "Peak · "}
            {label}
          </p>
          <p>Drag to rotate · Hover or tap to inspect</p>
        </div>
        <div role="group" aria-label="City time range" className="flex gap-1">
          {[null, 90, 30].map((n) => (
            <button
              key={n ?? "year"}
              type="button"
              aria-pressed={range === n}
              disabled={!ready}
              onClick={() => {
                setRange(n);
                city.current?.show(
                  n === null ? 0 : Math.max(0, days.length - n),
                );
              }}
              className="rounded-sm px-2.5 py-2 font-medium hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-foreground"
            >
              {n === null ? "Year" : `${n}d`}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}

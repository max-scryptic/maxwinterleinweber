"use client";

import { Box, Grid3X3, Pause, Play, RotateCcw } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useMemo,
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
  const [{ index, playing }, setPlayback] = useState({
    index: days.length - 1,
    playing: false,
  });

  useEffect(() => {
    const element = canvas.current!;
    let cancelled = false;
    import("./contribution-city")
      .then(({ createCity }) => {
        if (cancelled) return;
        city.current = createCity(
          element,
          marker.current!,
          days,
          setSelected,
          setPlayback,
        );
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
  const { peak, totals } = useMemo(() => {
    let sum = 0;
    let peak = start;
    const totals: number[] = [];
    for (let i = start; i < days.length; i++) {
      if (days[i].count > days[peak].count) peak = i;
      sum += days[i].count;
      totals.push(sum);
    }
    return { peak, totals };
  }, [days, start]);
  const through = start + index;
  const complete = !playing && through === days.length - 1;
  const focus = selected ?? (complete ? peak : through);
  const day = days[focus];
  const when = date.format(new Date(days[through].date));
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
          aria-valuemax={index + 1}
          aria-valuenow={focus - start + 1}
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
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-secondary/60 px-3 py-2">
        <button
          type="button"
          disabled={!ready}
          onClick={() => city.current?.togglePlayback()}
          className="inline-flex h-8 min-w-28 items-center justify-center gap-2 rounded-sm bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          {playing ? (
            <Pause className="size-3.5" aria-hidden />
          ) : (
            <Play className="size-3.5" aria-hidden />
          )}
          {playing ? "Pause" : complete ? "Time-lapse" : "Resume"}
        </button>
        <input
          type="range"
          min={0}
          max={totals.length - 1}
          value={index}
          disabled={!ready}
          aria-label="Time-lapse date"
          aria-valuetext={when}
          onChange={(event) =>
            city.current?.seek(event.currentTarget.valueAsNumber)
          }
          className="order-last h-6 w-full cursor-pointer accent-contrib-3 sm:order-none sm:w-auto sm:min-w-24 sm:flex-1"
        />
        <div className="ml-auto w-24 text-right text-xs tabular-nums">
          <p className="font-medium text-foreground">{when}</p>
          <p className="text-muted-foreground">
            {totals[index].toLocaleString("en")} total
          </p>
        </div>
      </div>
      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="space-y-1">
          <p className="font-medium text-foreground tabular-nums">
            {selected === null && complete && "Peak · "}
            {label}
          </p>
          <p>
            {playing
              ? "Quiet days play faster · Pause to inspect"
              : "Drag to rotate · Hover or tap to inspect"}
          </p>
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

"use client";

import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SceneLoader } from "./scene-loader";
import { use3D } from "./view-mode";
import type { Day } from "@/lib/github";
import styles from "./activity.module.css";
import type { createCity } from "./contribution-city";

const SpaceCanvas = dynamic(() => import("./space-canvas"), { ssr: false });

export function ActivityViews({
  days,
  heading,
  children,
}: {
  days: Day[];
  heading: ReactNode;
  children: ReactNode;
}) {
  const model = use3D();
  const [failed, setFailed] = useState(false);

  const [phase, setPhase] = useState<"static" | "loading" | "moving" | "ready">(
    "static",
  );
  const mounted = phase !== "static";
  const ready = phase === "ready";
  const sky = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const city = useRef<ReturnType<typeof createCity> | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [{ index, playing }, setPlayback] = useState({
    index: days.length - 1,
    playing: false,
  });

  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    import("./contribution-city")
      .then(({ createCity }) => {
        if (cancelled) return;
        city.current = createCity(
          {
            canvas: canvas.current!,
            marker: marker.current!,
            calendar: calendar.current!,
            panel: panel.current!,
            stage: stage.current!,
            sky: sky.current!,
          },
          days,
          setSelected,
          setPlayback,
          (open) => setPhase(open ? "ready" : "static"),
        );
        // Only mount the shared sky once the city has confirmed WebGL works.
        setPhase("moving");
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setPhase("static");
      });
    return () => {
      cancelled = true;
      city.current?.dispose();
      city.current = null;
    };
  }, [days, mounted]);

  // Keep the city mounted while it folds back into the calendar. Switching
  // off during the initial import instead cancels the pending setup.
  const [requested, setRequested] = useState(false);
  if (requested !== model) {
    setRequested(model);
    setFailed(false);
    if (phase === "ready" || phase === "moving") {
      setPhase("moving");
    } else {
      setPhase(model ? "loading" : "static");
      setSelected(null);
      setPlayback({ index: days.length - 1, playing: false });
    }
  }
  useEffect(() => {
    city.current?.expand(model);
  }, [model]);

  const complete = !playing && index === days.length - 1;
  const focus = selected ?? index;
  const day = days[focus];
  const when = date.format(new Date(day.date));
  const count = `${day.count.toLocaleString("en")} contribution${day.count === 1 ? "" : "s"}`;

  return (
    <>
      <div className="mb-6">{heading}</div>
      {failed && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          3D is unavailable. Showing the contribution grid instead.
        </p>
      )}
      <div ref={stage} className="relative [container-type:inline-size]">
        {phase === "loading" && (
          <SceneLoader label="Loading activity…" className="bg-background/85" />
        )}
        <div ref={calendar} inert={mounted} aria-hidden={mounted}>
          {children}
        </div>
        {mounted && (
          <figure
            ref={panel}
            inert={!ready}
            aria-hidden={!ready}
            className="absolute inset-x-0 top-0 opacity-0"
          >
            <div className="relative" data-theme="dark">
              <div aria-hidden className={styles.sky}>
                <div ref={sky} className="size-full opacity-0">
                  {phase !== "loading" && <SpaceCanvas />}
                </div>
              </div>
              <canvas
                ref={canvas}
                role="slider"
                aria-label="Daily contributions. Use arrow keys to explore days."
                aria-valuemin={1}
                aria-valuemax={index + 1}
                aria-valuenow={focus + 1}
                aria-valuetext={`${when} · ${count}`}
                tabIndex={0}
                className="block h-[clamp(13rem,calc(32cqw_+_24px),21rem)] w-full cursor-grab touch-pan-y rounded-sm active:cursor-grabbing"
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
            </div>
            <div
              data-playback
              className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-card/70 dark:bg-white/5 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => city.current?.togglePlayback()}
                className="inline-flex h-8 items-center justify-center gap-2 rounded-sm bg-primary px-2 sm:min-w-28 sm:px-3 text-xs font-medium text-primary-foreground"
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
                max={days.length - 1}
                value={index}
                aria-label="Time-lapse date"
                aria-valuetext={date.format(new Date(days[index].date))}
                onChange={(event) =>
                  city.current?.seek(event.currentTarget.valueAsNumber)
                }
                className="order-last h-6 w-full cursor-pointer accent-contrib-3 sm:order-none sm:w-auto sm:min-w-24 sm:flex-1"
              />
              <div className="ml-auto text-right sm:w-28 text-xs tabular-nums">
                <p className="font-medium text-foreground">{when}</p>
                <p className="text-muted-foreground">{count}</p>
              </div>
            </div>
          </figure>
        )}
      </div>
    </>
  );
}

const date = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

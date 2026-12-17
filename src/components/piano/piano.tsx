"use client";

import { useEffect, useEffectEvent, useRef } from "react";

export type PianoStatus = "loading" | "ready" | "unavailable";

export function GrandPiano({
  progress,
  status,
  onStatus,
}: {
  progress: number;
  status: PianoStatus;
  onStatus: (status: PianoStatus) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const setProgress = useRef<((amount: number) => void) | null>(null);
  const sync = useEffectEvent(() => setProgress.current?.(progress));

  useEffect(() => {
    sync();
  }, [progress]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    // Goals is the last section. Defer Three.js and the model until nearby.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        import("./scene")
          .then(async ({ createScene }) => {
            if (cancelled) return;
            const scene = await createScene(element);
            dispose = scene.dispose;
            if (cancelled) return dispose();
            setProgress.current = scene.setProgress;
            sync();
            onStatus("ready");
          })
          .catch(() => {
            if (!cancelled) onStatus("unavailable");
          });
      },
      { rootMargin: "600px" },
    );
    observer.observe(element);

    return () => {
      cancelled = true;
      observer.disconnect();
      setProgress.current = null;
      dispose?.();
    };
  }, [onStatus]);

  if (status === "unavailable") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        The 3D grand piano couldn&apos;t load. Current savings are shown below.
      </p>
    );
  }

  return (
    <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-[0.25rem] border border-border bg-white">
      {status === "loading" && (
        <span role="status" className="text-sm text-neutral-500">
          Loading 3D piano…
        </span>
      )}
      <canvas
        ref={canvas}
        aria-label="3D grand piano. Drag or use the arrow keys to rotate."
        tabIndex={status === "ready" ? 0 : -1}
        className={`absolute inset-0 size-full cursor-grab touch-pan-y transition-opacity duration-300 outline-offset-[-3px] active:cursor-grabbing motion-reduce:transition-none ${
          status === "ready" ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

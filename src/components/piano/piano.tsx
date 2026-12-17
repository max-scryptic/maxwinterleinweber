"use client";

import Image from "next/image";
import { useEffect, useRef, useEffectEvent } from "react";

import grandPiano from "@/assets/goals/grand-piano.jpg";
import { PhotoModelSwitch, type Mode } from "@/components/photo-model-switch";

function prefetch() {
  void import("./scene").catch(() => {
    // Keep the photo if the scene cannot be loaded.
  });
}

export function GrandPiano({
  mode,
  choose,
  progress,
}: {
  mode: Mode;
  choose: (mode: Mode) => void;
  progress: number;
}) {
  const setProgress = useRef<((amount: number) => void) | null>(null);
  const sync = useEffectEvent(() => setProgress.current?.(progress));
  const fallback = useEffectEvent(() => choose("photo"));

  useEffect(() => {
    sync();
  }, [progress]);

  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    import("./scene")
      .then(async ({ createScene }) => {
        if (cancelled) return;
        const scene = await createScene(element);
        dispose = scene.dispose;
        if (cancelled) return dispose();
        setProgress.current = scene.setProgress;
        sync();
      })
      .catch(() => {
        if (!cancelled) fallback();
      });

    return () => {
      cancelled = true;
      setProgress.current = null;
      dispose?.();
    };
  }, [mode]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative aspect-square w-full overflow-hidden rounded-[0.25rem] border border-border bg-white">
        <Image
          src={grandPiano}
          alt="A black grand piano with its lid open, and a piano bench"
          sizes="(min-width: 768px) 36rem, 100vw"
          className="w-full"
          draggable={false}
        />
        {mode === "model" && (
          <canvas
            ref={canvas}
            aria-label="3D grand piano. Drag or use the arrow keys to rotate."
            tabIndex={0}
            className="absolute inset-0 size-full cursor-grab touch-pan-y bg-white opacity-0 transition-opacity duration-300 outline-offset-[-3px] active:cursor-grabbing motion-reduce:transition-none"
          />
        )}
      </div>
      <PhotoModelSwitch
        label="Piano"
        mode={mode}
        choose={choose}
        prefetch={prefetch}
      />
    </div>
  );
}

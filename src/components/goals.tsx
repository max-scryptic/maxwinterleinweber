"use client";

import Image from "next/image";
import grandPiano from "@/assets/goals/grand-piano.jpg";
import { use3D } from "./view-mode";
import { useState, type PointerEvent } from "react";
import { GrandPiano, type PianoStatus } from "./piano/piano";

/*
 * A new Steinway Model D, the concert grand and the top of the range, at the
 * top of its 2026 UK price range (£200,000 to £250,000+).
 */
const TARGET = 250_000;

// Where the count started: £80,000 of debt to clear before saving begins.
const START = -80_000;

// Where things stand now. Move this as the debt is paid and the savings grow.
const CURRENT = -80_000;

// What one block of the bar is worth.
const BLOCK = 10_000;

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

// Short form for the markers under the bar: -£80k, £0, £250k.
const short = (value: number) =>
  `${value < 0 ? "-" : ""}£${Math.abs(value) / 1000}${value === 0 ? "" : "k"}`;

export function Goals() {
  return (
    <div className="max-w-xl">{use3D() ? <PianoGoal /> : <StaticGoal />}</div>
  );
}

function StaticGoal() {
  return (
    <>
      <Image
        src={grandPiano}
        alt="A black grand piano with its lid open, and a piano bench"
        sizes="(min-width: 768px) 36rem, 100vw"
        className="w-full rounded-[0.25rem] border border-border bg-white"
        draggable={false}
      />
      <Progress preview={null} />
    </>
  );
}

export function assemblyProgress(preview: number | null) {
  return preview === null ? 1 : preview / (preview < 0 ? -START : TARGET);
}

function PianoGoal() {
  const [status, setStatus] = useState<PianoStatus>("loading");
  const [preview, setPreview] = useState<number | null>(null);
  // Outside a preview, always show the completed goal.
  const progress = assemblyProgress(preview);

  if (status === "unavailable") return <StaticGoal />;

  return (
    <>
      <GrandPiano progress={progress} status={status} onStatus={setStatus} />
      <Progress
        preview={preview}
        scrub={status === "ready" ? setPreview : undefined}
      />
    </>
  );
}

/**
 * The saving as an XP bar: a row of blocks, each worth BLOCK, running from the
 * starting debt up to the price of the piano. Ground made since the start is
 * gold, debt still owed is red and what is left to save is empty. A marker
 * under the bar shows £0, where the debt is cleared and the saving starts.
 */
export function Progress({
  preview,
  scrub,
}: {
  preview: number | null;
  scrub?: (amount: number | null) => void;
}) {
  const start = START;
  const target = TARGET;
  const current = preview ?? CURRENT;
  const count = Math.ceil((target - start) / BLOCK);
  const blocks = Array.from({ length: count }, (_, i) => {
    const from = start + i * BLOCK;
    const to = from + BLOCK;
    if (to <= current) return "bg-amber-500";
    if (from < 0) return "bg-destructive";
    return "bg-foreground/10";
  });

  /*
   * Where £0 falls, measured to the middle of the gap between two blocks.
   * Blocks share the row's width less the gaps, so every block plus its gap is
   * (width + gap) / count wide, and the k-th gap is centred one half-gap
   * before k of those.
   */
  function marker(amount: number) {
    const fraction = (amount - start) / (target - start);
    return `clamp(0px, ${fraction} * (100% + 4px) - 2px, 100%)`;
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    if (!scrub || !event.isPrimary) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left;
    // Match the gap centres, with a small landing zone at zero and both ends.
    const amount = start + ((x + 2) / (width + 4)) * (target - start);
    const snap = ((target - start) * 4) / width;
    if (x <= 4) scrub(start);
    else if (x >= width - 4) scrub(target);
    else scrub(Math.abs(amount) < snap ? 0 : Math.round(amount / 1000) * 1000);
  }

  return (
    <div className="mt-8 font-mono text-xs tracking-wider uppercase">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h3 className="font-sans font-semibold tracking-[0.14em] text-faint-foreground">
          {preview === null ? "Current progress" : "Preview"}
        </h3>
        <p className="text-muted-foreground tabular-nums">
          <span
            className={current < 0 ? "text-destructive" : "text-foreground"}
          >
            {gbp.format(current)}
          </span>{" "}
          / {gbp.format(target)}
        </p>
      </div>

      <div
        role={scrub ? "slider" : "img"}
        aria-label={
          scrub
            ? "Preview piano savings"
            : `Current progress: ${gbp.format(current)} of ${gbp.format(target)}`
        }
        aria-valuemin={scrub && start}
        aria-valuemax={scrub && target}
        aria-valuenow={scrub && current}
        aria-valuetext={scrub && gbp.format(current)}
        tabIndex={scrub ? 0 : undefined}
        className={
          scrub && "cursor-ew-resize touch-pan-y rounded-sm outline-offset-4"
        }
        onPointerEnter={point}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => scrub?.(null)}
        onPointerCancel={() => scrub?.(null)}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") scrub?.(null);
        }}
        onBlur={() => scrub?.(null)}
        onKeyDown={(e) => {
          if (!scrub) return;
          const values: Record<string, number | null> = {
            Home: start,
            End: target,
            ArrowRight: current + BLOCK,
            ArrowUp: current + BLOCK,
            ArrowLeft: current - BLOCK,
            ArrowDown: current - BLOCK,
            Escape: null,
          };
          if (!Object.hasOwn(values, e.key)) return;
          e.preventDefault();
          const amount = values[e.key];
          scrub(
            amount === null ? null : Math.max(start, Math.min(target, amount)),
          );
        }}
      >
        <div className="relative flex h-5 gap-1">
          {preview !== null && (
            <div
              className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-1 ring-background"
              style={{ left: marker(preview) }}
            />
          )}
          {blocks.map((fill, i) => (
            <div key={i} className={`flex-1 rounded-[2px] ${fill}`} />
          ))}
        </div>

        <div className="relative mt-2 h-4 text-muted-foreground normal-case tabular-nums">
          <span className="absolute left-0">{short(start)}</span>
          {start < 0 && (
            <span
              className="absolute -translate-x-1/2"
              style={{ left: marker(0) }}
            >
              £0
            </span>
          )}
          <span className="absolute right-0">{short(target)}</span>
        </div>
      </div>
    </div>
  );
}

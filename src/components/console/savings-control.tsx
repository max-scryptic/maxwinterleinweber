import type { PointerEvent } from "react";
import { START, CURRENT, BLOCK, TARGET, gbp } from "@/lib/piano-goal";
import type { Layout } from "./placement";
import { shot, magnetPoint, project } from "./views";
import styles from "./console.module.css";

export function SavingsControl({
  layout,
  angle,
  preview,
  scrub,
  highlight,
}: {
  layout: Layout;
  angle: number;
  preview: number | null;
  scrub: (value: number | null) => void;
  highlight: (name: string | null) => void;
}) {
  const pose = shot("piano", layout, 0, angle);
  const [x, y] = project(pose, magnetPoint(layout, 0));
  const [endX, endY] = project(pose, magnetPoint(layout, 1));
  const dx = endX - x,
    dy = endY - y,
    length = Math.hypot(dx, dy);
  const current = preview ?? CURRENT;

  // Project the pointer onto the sloping rail, even after the camera rotates.
  function point(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - rect.width / 2;
    const py = e.clientY - rect.top - rect.height / 2;
    const fraction = 0.5 + (px * dx + py * dy) / (length * length);
    const amount = START + fraction * (TARGET - START);
    const snap = (5 * (TARGET - START)) / length;
    scrub(
      amount <= START + snap
        ? START
        : amount >= TARGET - snap
          ? TARGET
          : Math.abs(amount) < snap
            ? 0
            : Math.round(amount / 1000) * 1000,
    );
  }
  function reset() {
    scrub(null);
    highlight(null);
  }
  return (
    <div
      className={styles.magnet}
      style={{
        left: layout.width / 2 + x + dx / 2,
        top: layout.height / 2 + y + dy / 2,
        width: length + Math.max(32, pose.unit * 1.3),
        height: Math.max(44, pose.unit * 1.5),
        rotate: Math.atan2(dy, dx) + "rad",
      }}
      role="slider"
      aria-label="Preview piano savings"
      aria-valuemin={START}
      aria-valuemax={TARGET}
      aria-valuenow={current}
      aria-valuetext={
        gbp.format(current) +
        " of " +
        gbp.format(TARGET) +
        " for a Steinway Model D"
      }
      tabIndex={0}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !e.buttons) {
          highlight("savings-magnet");
          point(e);
        }
      }}
      onPointerMove={(e) => {
        if (!e.buttons || e.currentTarget.hasPointerCapture(e.pointerId))
          point(e);
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        highlight("savings-magnet");
        point(e);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== "mouse") reset();
      }}
      onPointerLeave={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) reset();
      }}
      onPointerCancel={reset}
      onFocus={() => highlight("savings-magnet")}
      onBlur={reset}
      onKeyDown={(e) => {
        const values: Record<string, number | null> = {
          Home: START,
          End: TARGET,
          ArrowLeft: current - BLOCK,
          ArrowDown: current - BLOCK,
          ArrowRight: current + BLOCK,
          ArrowUp: current + BLOCK,
          Escape: null,
        };
        if (!Object.hasOwn(values, e.key)) return;
        if (e.key === "Escape" && preview === null) return;
        e.preventDefault();
        const value = values[e.key];
        scrub(value === null ? null : Math.max(START, Math.min(TARGET, value)));
      }}
    />
  );
}

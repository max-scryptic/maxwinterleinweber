import { useRef } from "react";
import { GITHUB_PROFILE, GITHUB_USER } from "@/lib/github";
import {
  contributions,
  base,
  turnPage,
  type Selection,
  type ModelView,
} from "./model-layout";
import type { Layout } from "./placement";
import { modelAt, project, shot } from "./views";
import styles from "./console.module.css";

export function ModelControls({
  model,
  layout,
  change,
  highlight,
}: {
  model: ModelView;
  layout: Layout;
  change: (s: Selection) => void;
  highlight: (name: string | null) => void;
}) {
  const { offset, limit, selected, buildings } = model;
  const pose = shot("activity", layout);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  function place(
    x: number,
    z: number,
    width: number,
    depth: number,
    height = 0,
  ) {
    const [left, top] = project(pose, [
      modelAt[0] + x,
      modelAt[1] + base.top + height / 2,
      modelAt[2] + z,
    ]);
    return {
      left: layout.width / 2 + left,
      top: layout.height / 2 + top,
      width: width * pose.unit,
      height:
        (depth * Math.sin(pose.pitch) + height * Math.cos(pose.pitch)) *
        pose.unit,
      rotate: -Math.atan(Math.sin(pose.pitch) * Math.tan(pose.azimuth)) + "rad",
    };
  }
  function glow(name: string) {
    return {
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType !== "touch") highlight(name);
      },
      onPointerLeave: () => highlight(null),
      onFocus: (e: React.FocusEvent) => {
        if (e.currentTarget.matches(":focus-visible")) highlight(name);
      },
      onBlur: () => highlight(null),
    };
  }
  function shift(direction: 1 | -1) {
    const next = turnPage(model, direction);
    if (next.offset === offset) return;
    highlight(null);
    change(next);
  }
  return (
    <section
      className={styles.maquette}
      aria-label="GitHub activity"
      onPointerDown={(e) => {
        if (e.isPrimary) {
          start.current = { x: e.clientX, y: e.clientY };
          suppressClick.current = false;
        }
      }}
      onPointerMove={(e) => {
        if (start.current === null || !e.buttons || !e.isPrimary) return;
        if (
          Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) >
          12
        ) {
          suppressClick.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || start.current === null) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > Math.max(32, Math.abs(dy))) {
          suppressClick.current = true;
          shift(dx > 0 ? 1 : -1);
        } else if (
          e.pointerType === "touch" &&
          !suppressClick.current &&
          e.target instanceof HTMLButtonElement
        ) {
          // A browser may discard the first native click after a fast flick.
          // Activate on release and ignore the duplicate click if it arrives.
          suppressClick.current = true;
          e.target.focus({ preventScroll: true });
          e.target.click();
        }
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onClickCapture={(e) => {
        if (suppressClick.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && selected)
          change({ offset, day: null });
      }}
      onKeyDown={(e) => {
        if (e.key === "PageUp" || e.key === "PageDown") {
          e.preventDefault();
          shift(e.key === "PageUp" ? 1 : -1);
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          change({ offset: e.key === "Home" ? limit : 0, day: null });
        } else if (e.key === "Escape" && selected) {
          e.preventDefault();
          change({ offset, day: null });
        }
      }}
    >
      {buildings.map(({ day, x, z, height, label }, i) => (
        <button
          key={i}
          aria-label={label}
          aria-pressed={selected?.day.date === day.date}
          style={place(x, z, 0.9, 0.68, height)}
          {...glow("day-" + i)}
          onClick={() =>
            change({
              offset,
              day: selected?.day.date === day.date ? null : day.date,
            })
          }
        />
      ))}
      {limit > 0 &&
        ([1, -1] as const).map((direction) => (
          <button
            key={direction}
            aria-label={direction === 1 ? "Earlier days" : "Later days"}
            disabled={direction === 1 ? offset === limit : offset === 0}
            style={place(-direction * base.arrowX, base.panelZ, 1, 1, 0.16)}
            {...glow("page-" + direction)}
            onClick={() => shift(direction)}
          />
        ))}
      <a
        href={GITHUB_PROFILE}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          "GitHub profile of " +
          GITHUB_USER +
          (buildings.length
            ? ", " + contributions(model.total) + " over the past year"
            : "")
        }
        style={place(0, base.panelZ, 4.74, 0.91, 0.1)}
        {...glow("github-link")}
      />
      <output className="sr-only">{selected?.label ?? model.range}</output>
    </section>
  );
}

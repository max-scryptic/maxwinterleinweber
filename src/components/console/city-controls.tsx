import { useRef } from "react";
import { GITHUB_PROFILE, GITHUB_USER } from "@/lib/github";
import {
  contributions,
  streetLevel,
  turnPage,
  type Selection,
  type Street,
} from "./city-layout";
import type { Layout } from "./placement";
import { back, project, shot } from "./views";
import styles from "./console.module.css";

export function CityControls({
  street,
  layout,
  change,
  highlight,
}: {
  street: Street;
  layout: Layout;
  change: (s: Selection) => void;
  highlight: (name: string | null) => void;
}) {
  const { frame, offset, limit, selected, buildings } = street;
  const pose = shot("activity", layout);
  const horizontal = pose.unit,
    vertical = horizontal * Math.cos(pose.pitch);
  const [cx, cy] = project(pose, [frame.center, 0, back]);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  function place(x: number, y: number, width: number, height: number) {
    return {
      left: layout.width / 2 + cx + x * horizontal,
      top: layout.height / 2 + cy - y * vertical,
      width: width * horizontal,
      height: height * vertical,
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
    const next = turnPage(street, direction);
    if (next.offset === offset) return;
    highlight(null);
    change(next);
  }
  return (
    <section
      className={styles.skyline}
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
      {buildings.map(({ day, x, width, height, label }, i) => (
        <button
          key={i}
          aria-label={label}
          aria-pressed={selected?.day.date === day.date}
          style={place(
            x,
            streetLevel + height / 2,
            width / 0.89,
            height + 0.34,
          )}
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
            style={place(
              frame.panelX - direction * frame.panel * 0.4,
              0.6 + frame.rise / 2,
              frame.panel * 0.2,
              frame.rise,
            )}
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
            ? ", " + contributions(street.total) + " over the past year"
            : "")
        }
        style={place(
          frame.panelX,
          0.6 + frame.rise / 2,
          frame.panel * (limit ? 0.6 : 1),
          frame.rise,
        )}
        {...glow("github-link")}
      />
      <output className="sr-only">{selected?.label ?? street.range}</output>
    </section>
  );
}

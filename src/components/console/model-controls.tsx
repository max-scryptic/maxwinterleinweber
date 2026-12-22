import { useRef, useState } from "react";
import { invalidate } from "@react-three/fiber";
import { GITHUB_PROFILE, GITHUB_USER } from "@/lib/github";
import { contributions, type Cell, type ModelView } from "./model-layout";
import type { Layout } from "./placement";
import { hologramPoint, modelAt, project, shot } from "./views";
import styles from "./console.module.css";

export function ModelControls({
  model,
  spin: spinRef,
  selected,
  switchView,
  layout,
  change,
  highlight,
}: {
  model: ModelView;
  spin: React.RefObject<number>;
  selected?: Cell;
  switchView: () => void;
  layout: Layout;
  change: (day: string | null) => void;
  highlight: (name: string | null) => void;
}) {
  const { cells, frame, step } = model;
  // During a drag only update Three. Reproject the day buttons on release.
  const [rotation, setRotation] = useState(0);
  const base = { ...frame, yaw: frame.yaw + (frame.city ? rotation : 0) };
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const pose = shot("activity", layout);
  const start = useRef<{ x: number; y: number; from: number } | null>(null);
  const suppressClick = useRef(false);
  function panel(x: number, width: number, height: number, header = false) {
    const scale = header ? 1 : base.baseScale;
    const [dx, dy] = project(pose, [
      modelAt[0] + x * scale,
      modelAt[1] +
        (header ? base.header / Math.cos(pose.pitch) : base.panelY * scale),
      modelAt[2] + (header ? 0 : base.panelZ * scale),
    ]);
    return {
      left: layout.width / 2 + dx,
      top: layout.height / 2 + dy,
      width: Math.max(40, width * scale * pose.unit),
      height: Math.max(40, height * scale * pose.unit),
      zIndex: 1000,
    };
  }
  function building({ x, z, height }: Cell) {
    const center = project(pose, hologramPoint(base, x, 0, z));
    if (!base.city)
      return {
        left: layout.width / 2 + center[0],
        top: layout.height / 2 + center[1],
        width: step * pose.unit,
        height: base.rowStep * pose.unit,
      };
    // Project the roof and both visible walls. Front buildings take priority
    // where their silhouettes overlap. Every day also has a flat grid target.
    const half = Math.min(step, base.rowStep) * 0.46;
    const sx = Math.sin(base.yaw) < 0 ? -1 : 1;
    const sz = Math.cos(base.yaw) < 0 ? -1 : 1;
    const corners = [
      [-1, -1, height],
      [1, -1, height],
      [1, 1, height],
      [1, 1, 0],
      [-1, 1, 0],
      [-1, -1, 0],
    ].map(([dx, dz, y]) =>
      project(
        pose,
        hologramPoint(base, x + dx * half * sx, y, z + dz * half * sz),
      ),
    );
    const xs = corners.map(([px]) => px),
      ys = corners.map(([, py]) => py);
    const left = Math.min(...xs),
      top = Math.min(...ys);
    const polygon = corners
      .map(([px, py]) => px - left + "px " + (py - top) + "px")
      .join(",");
    return {
      left: layout.width / 2 + left,
      top: layout.height / 2 + top,
      translate: "none",
      width: Math.max(...xs) - left,
      height: Math.max(...ys) - top,
      clipPath: "polygon(" + polygon + ")",
      zIndex: Math.round(
        500 + 50 * (z * Math.cos(base.yaw) - x * Math.sin(base.yaw)),
      ),
    };
  }
  function glow(name: string) {
    return {
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType !== "touch" && !e.buttons) highlight(name);
      },
      onPointerLeave: () => highlight(null),
      onFocus: (e: React.FocusEvent) => {
        if (e.currentTarget.matches(":focus-visible")) highlight(name);
      },
      onBlur: () => highlight(null),
    };
  }
  function commitRotation(value: number) {
    spinRef.current = Math.atan2(Math.sin(value), Math.cos(value));
    setRotation(spinRef.current);
    invalidate();
  }
  function rotate(direction: number) {
    highlight(null);
    commitRotation(rotation + (direction * Math.PI) / 12);
  }
  function finish() {
    start.current = null;
    if (suppressClick.current && base.city) commitRotation(spinRef.current);
  }
  return (
    <section
      className={styles.maquette}
      aria-label="GitHub activity"
      data-spinnable={base.city || undefined}
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0) {
          start.current = { x: e.clientX, y: e.clientY, from: rotation };
          suppressClick.current = false;
        }
      }}
      onPointerMove={(e) => {
        if (start.current === null || !e.buttons || !e.isPrimary) return;
        const dx = e.clientX - start.current.x;
        if (
          !suppressClick.current &&
          Math.hypot(dx, e.clientY - start.current.y) < 6
        )
          return;
        if (!suppressClick.current) {
          e.currentTarget.setPointerCapture(e.pointerId);
          suppressClick.current = true;
          highlight(null);
        }
        if (base.city) {
          spinRef.current =
            start.current.from + (dx * Math.PI) / (base.width * pose.unit);
          invalidate();
        }
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || start.current === null) return;
        finish();
        if (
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
      onPointerCancel={finish}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (suppressClick.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (!suppressClick.current && e.target === e.currentTarget && selected)
          change(null);
      }}
      onKeyDown={(e) => {
        if (base.city && (e.key === "PageUp" || e.key === "PageDown")) {
          e.preventDefault();
          rotate(e.key === "PageUp" ? -1 : 1);
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          buttons.current[e.key === "Home" ? 0 : cells.length - 1]?.focus({
            preventScroll: true,
          });
        } else if (e.key === "Escape" && selected) {
          e.preventDefault();
          change(null);
        }
      }}
    >
      {cells.map(({ day, label }, i) => (
        <button
          key={i}
          ref={(node) => {
            buttons.current[i] = node;
          }}
          aria-label={label}
          aria-pressed={selected?.day.date === day.date}
          tabIndex={
            (selected ? selected.day === day : i === cells.length - 1) ? 0 : -1
          }
          style={building(cells[i])}
          {...glow("day-" + day.date)}
          onKeyDown={(e) => {
            const move = {
              ArrowLeft: -7,
              ArrowRight: 7,
              ArrowUp: -1,
              ArrowDown: 1,
            }[e.key];
            if (!move) return;
            e.preventDefault();
            const next = cells[i + move];
            if (
              next &&
              (Math.abs(move) === 7
                ? next.row === cells[i].row
                : next.column === cells[i].column)
            )
              buttons.current[i + move]?.focus({ preventScroll: true });
          }}
          onClick={() =>
            change(selected?.day.date === day.date ? null : day.date)
          }
        />
      ))}
      {base.city &&
        ([1, -1] as const).map((direction) => (
          <button
            key={direction}
            aria-label={
              direction === 1 ? "Spin skyline left" : "Spin skyline right"
            }
            style={panel(base.readoutX - direction * base.arrowX, 0.95, 0.92)}
            data-fx="hologram"
            {...glow("spin-" + direction)}
            onClick={() => rotate(-direction)}
          />
        ))}
      <button
        aria-label={base.city ? "Show contribution grid" : "Show city skyline"}
        style={panel(base.switchX, base.switchWidth, 0.95)}
        data-fx="hologram"
        {...glow("projection-switch")}
        onClick={switchView}
      />
      <a
        href={GITHUB_PROFILE}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          "GitHub profile of " +
          GITHUB_USER +
          (cells.length
            ? ", " + contributions(model.total) + " over the past year"
            : "")
        }
        style={panel(
          0,
          base.headerWidth * 0.85,
          base.compact ? 2.1 : 1.3,
          true,
        )}
        {...glow("github-link")}
      />
      <output className="sr-only">
        {!cells.length
          ? "Activity unavailable"
          : (selected?.label ??
            contributions(model.total) + " over the past year")}
      </output>
    </section>
  );
}

import { type Layout } from "./placement";
import { shot } from "./views";
import {
  strips,
  switches,
  switchZ,
  readout,
  faderStart,
  faderTravel,
} from "./mix-layout";
import { flatMix, type Mix } from "./spectrum";
import styles from "./console.module.css";

export function MixControls({
  layout,
  mix,
  change,
  rave,
  toggle,
  highlight,
}: {
  layout: Layout;
  mix: Mix;
  change: (mix: Mix) => void;
  rave: boolean;
  toggle: () => void;
  highlight: (name: string | null) => void;
}) {
  const pose = shot("mixer", layout);
  // The camera looks squarely along the rails. Correct for foreshortening
  // and for the height of each handle above the printed faceplate.
  const scale = pose.unit * layout.mixerScale,
    dz = scale * Math.sin(pose.pitch);
  function target(x: number, z: number, y: number, w: number, h: number) {
    return {
      left: layout.width / 2 + x * scale,
      top:
        layout.height / 2 +
        pose.dy +
        z * dz -
        (y - 0.15) * Math.cos(pose.pitch) * scale,
      width: w * scale,
      height: h * dz,
      transform: "translate(-50%,-50%)",
    };
  }
  function glow(id: string) {
    return {
      onPointerEnter: () => highlight("mix-" + id),
      onPointerLeave: () => highlight(null),
      onFocus: () => highlight("mix-" + id),
      onBlur: () => highlight(null),
    };
  }
  return (
    <section className={styles.gear} aria-label="Mixer effects">
      {strips.map(({ id, label, x }) => {
        const style = target(
          x,
          faderStart - faderTravel / 2,
          0.3,
          0.57,
          faderTravel + 0.28,
        );
        function set(value: number) {
          const next = Math.max(0, Math.min(100, Math.round(value)));
          if (next !== mix[id]) change({ ...mix, [id]: next });
        }
        function slide(e: React.PointerEvent<HTMLButtonElement>) {
          const bounds = e.currentTarget.getBoundingClientRect();
          set(
            50 +
              ((bounds.top + bounds.height / 2 - e.clientY) * 100) /
                (dz * faderTravel),
          );
        }
        return (
          <button
            key={id}
            role="slider"
            data-fx="none"
            aria-label={label}
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={mix[id]}
            aria-valuetext={readout(id, mix[id])}
            style={{ ...style, touchAction: "none", cursor: "ns-resize" }}
            {...glow(id)}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              slide(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) slide(e);
            }}
            onDoubleClick={() => set(0)}
            onKeyDown={(e) => {
              const keys: Record<string, number> = {
                ArrowUp: mix[id] + 2,
                ArrowRight: mix[id] + 2,
                ArrowDown: mix[id] - 2,
                ArrowLeft: mix[id] - 2,
                PageUp: mix[id] + 10,
                PageDown: mix[id] - 10,
                Home: 0,
                End: 100,
              };
              if (Object.hasOwn(keys, e.key)) {
                e.preventDefault();
                set(keys[e.key]);
              }
            }}
          />
        );
      })}
      {switches.map(({ id, x, label }) => (
        <button
          key={id}
          data-fx="switch"
          aria-label={label}
          aria-pressed={id === "rave" ? rave : undefined}
          {...glow(id)}
          style={{ ...target(x, switchZ, 0.25, 0.53, 0.34), minHeight: 40 }}
          onClick={() => (id === "rave" ? toggle() : change(flatMix))}
        />
      ))}
    </section>
  );
}

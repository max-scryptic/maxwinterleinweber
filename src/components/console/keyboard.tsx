import { useEffect, useRef, useState } from "react";
import { pianoKeys, type Layout, type Point } from "./placement";
import { project, type Shot } from "./views";
import styles from "./console.module.css";
import { pianoTone } from "./piano-tone";

function keyTarget(layout: Layout, i: number, pose: Shot) {
  const [x, y, z] = layout.keyboard;
  const scale = layout.compact ? 0.62 : 1;
  const key = pianoKeys[i];
  const [width, height, depth] = key.size;
  const center: Point = [
    x + (Math.cos(0.12) * key.x - Math.sin(0.12) * key.z) * scale,
    y + (key.y + height / 2) * scale,
    z + (Math.sin(0.12) * key.x + Math.cos(0.12) * key.z) * scale,
  ];
  // Project both axes of the key top. The shorter raised keys get first
  // pick where they overlap the white keys at the back of the keyboard.
  const angle = pose.azimuth - 0.12;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    tilt = Math.sin(pose.pitch);
  const [dx, dy] = project(pose, center);
  return {
    left: layout.width / 2 + dx,
    top: layout.height / 2 + dy,
    width: (width + 0.03) * scale * pose.unit,
    height: (depth + 0.1) * scale * pose.unit,
    transform: `translate(-50%, -50%) matrix(${c}, ${-s * tilt}, ${s}, ${c * tilt}, 0, 0)`,
    zIndex: key.sharp ? 1 : 0,
  };
}

export function Keyboard({
  layout,
  pose,
  sound,
  press,
  highlight,
}: {
  layout: Layout;
  pose: Shot;
  sound: boolean;
  press: (index: number | null) => void;
  highlight: (name: string | null) => void;
}) {
  const tapped = useRef<number | null>(null);
  const voices = useRef(new Map<number, HTMLAudioElement>());
  const release = useRef<number>(undefined);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const bank = voices.current;
    return () => {
      window.clearTimeout(release.current);
      press(null);
      for (const audio of bank.values()) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
      }
      bank.clear();
    };
  }, [press]);
  useEffect(() => {
    if (!sound) for (const audio of voices.current.values()) audio.pause();
  }, [sound]);

  function play(index: number) {
    window.clearTimeout(release.current);
    press(index);
    release.current = window.setTimeout(() => press(null), 280);
    if (!sound) return;
    let voice = voices.current.get(index);
    if (!voice) {
      voice = new Audio(URL.createObjectURL(pianoTone(index)));
      voices.current.set(index, voice);
    } else voice.currentTime = 0;
    setBlocked(false);
    void voice.play().catch((error) => {
      if (error.name !== "AbortError") setBlocked(true);
    });
  }
  return (
    <section aria-label="MIDI keyboard" className={styles.gear}>
      {pianoKeys.map(({ name }, i) => {
        const style = keyTarget(layout, i, pose);
        if (style.left < 0 || style.left > layout.width) return null;
        return (
          <button
            key={name}
            data-note={i}
            data-fx="none"
            aria-label={"Play " + name}
            style={style}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") highlight("key-" + i);
            }}
            onPointerLeave={() => highlight(null)}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible"))
                highlight("key-" + i);
            }}
            onBlur={() => highlight(null)}
            onPointerDown={(event) => {
              // Touch browsers can snap a press to a nearby black key.
              // Keep the original hit, then play within the click gesture.
              const hit = document.elementFromPoint(
                event.clientX,
                event.clientY,
              );
              const pitch = hit?.getAttribute("data-note");
              tapped.current = pitch == null ? i : Number(pitch);
            }}
            onPointerCancel={() => {
              tapped.current = null;
            }}
            onClick={(event) => {
              play(event.detail === 0 ? i : (tapped.current ?? i));
              tapped.current = null;
            }}
          />
        );
      })}
      {blocked && (
        <output className={styles.status}>Keyboard audio unavailable</output>
      )}
    </section>
  );
}

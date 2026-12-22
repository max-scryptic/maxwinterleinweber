import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Mesh } from "three";
import {
  isSharp,
  keyAt,
  keyboardOutline,
  keyShape,
  slideKeys,
} from "./grand-keys";
import type { Layout } from "./placement";
import type { StudioSound } from "./studio-sound";
import type { Shot } from "./views";

// The model's 88 keys share one mesh, so light the pressed ones with a few
// strips laid over them. Two hands and a slide never need more than this.
const strips = Array.from({ length: 16 }, (_, i) => i);

export function GrandKeys({ fx }: { fx: StudioSound }) {
  const lights = useRef<(Mesh | null)[]>([]);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => fx.onKeys(invalidate), [fx, invalidate]);
  useFrame(() => {
    const held = [...fx.keys.keys()].slice(-strips.length);
    lights.current.forEach((light, i) => {
      if (!light) return;
      const midi = held[i];
      light.visible = midi !== undefined;
      if (!light.visible) return;
      const { at, size } = keyShape(midi);
      light.position.set(...at);
      light.scale.set(...size);
    });
  });
  return (
    <group name="grand-keys">
      {strips.map((i) => (
        <mesh
          key={i}
          visible={false}
          ref={(mesh) => {
            lights.current[i] = mesh;
          }}
        >
          <boxGeometry />
          <meshBasicMaterial color="#48ffdf" />
        </mesh>
      ))}
    </group>
  );
}

// One surface over the whole keyboard. The keys are only a few pixels wide,
// so press anywhere and slide, like running a finger along a real one.
export function GrandKeyboard({
  layout,
  pose,
  fx,
  onPlay,
}: {
  layout: Layout;
  pose: Shot;
  fx: StudioSound;
  onPlay: () => void;
}) {
  const last = useRef<number | null>(null);
  const cursor = useRef(60);
  const outline = keyboardOutline(pose, 0.045);
  const xs = outline.map(([x]) => x),
    ys = outline.map(([, y]) => y);
  const left = Math.min(...xs),
    top = Math.min(...ys);

  function play(midi: number, delay = 0) {
    cursor.current = midi;
    onPlay();
    fx.playKey(midi, delay);
  }
  function pitch(event: React.PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return keyAt(
      pose,
      event.clientX - box.left + left,
      event.clientY - box.top + top,
    );
  }
  return (
    <button
      aria-label="Grand piano keys"
      aria-keyshortcuts="ArrowLeft ArrowRight"
      data-fx="none"
      data-tag="Play the piano"
      style={{
        position: "absolute",
        zIndex: 4,
        left: layout.width / 2 + left,
        top: layout.height / 2 + top,
        width: Math.max(...xs) - left,
        height: Math.max(...ys) - top,
        clipPath:
          "polygon(" +
          outline
            .map(([x, y]) => x - left + "px " + (y - top) + "px")
            .join(",") +
          ")",
        cursor: "pointer",
        touchAction: "none",
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        // Dragging along the keys plays them. Elsewhere it turns the room.
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        last.current = pitch(event);
        play(last.current);
      }}
      onPointerMove={(event) => {
        if (last.current === null || !event.buttons) return;
        const midi = pitch(event);
        const keys = slideKeys(last.current, midi);
        keys.forEach((key, i) => play(key, i * 0.014));
        last.current = midi;
      }}
      onLostPointerCapture={() => {
        last.current = null;
      }}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const step = { ArrowLeft: -1, ArrowRight: 1, Enter: 0, " ": 0 }[
          event.key
        ];
        if (step === undefined) return;
        event.preventDefault();
        // Stay on the white keys, as sliding a finger along them would.
        let midi = cursor.current + step;
        if (isSharp(midi)) midi += step || 1;
        play(Math.max(21, Math.min(108, midi)));
      }}
    />
  );
}

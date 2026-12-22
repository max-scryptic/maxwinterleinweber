import {
  Footprints,
  MousePointer2,
  ArrowUpRight,
  Lightbulb,
} from "lucide-react";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { ignoreShortcut, type WalkEntry } from "./walk-shortcut";
import { stops, type Stop, type Walker } from "./walking";
import styles from "./console.module.css";

export function ControlMode({
  walking,
  toggle,
}: {
  walking: boolean;
  toggle: () => void;
}) {
  return (
    <div className={styles.controlMode} role="group" aria-label="Room controls">
      <button aria-pressed={!walking} onClick={() => walking && toggle()}>
        <MousePointer2 size={15} />
        Mouse
      </button>
      <button aria-pressed={walking} onClick={() => !walking && toggle()}>
        <Footprints size={16} />
        Character
      </button>
    </div>
  );
}

const keys = [
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowleft",
  "arrowdown",
  "arrowright",
];

export function WalkControls({
  entryRef,
  walker,
  activate,
  exit,
  lit,
  strolled,
}: {
  entryRef: WalkEntry;
  walker: Walker;
  activate: (stop: Stop) => void;
  exit: () => void;
  lit: boolean;
  strolled: boolean;
}) {
  const [stop, setStop] = useState(() => walker.nearby());
  const knob = useRef<HTMLSpanElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);
  const startRef = useRef<WalkEntry["current"]>(null);
  const onAction = useEffectEvent(activate);
  const onExit = useEffectEvent(exit);
  useLayoutEffect(() => {
    const pad = stick.current!;
    const initial = (startRef.current ??= entryRef.current);
    entryRef.current = null;
    const held = new Set(initial?.held);
    let firstKey = initial?.tap;
    let touch: number | undefined;
    function move(x: number, y: number, tap = false) {
      walker.move(x, y, tap);
      if (x || y) setMoved(true);
      if (knob.current)
        knob.current.style.transform = tap
          ? ""
          : "translate(" + x * 28 + "px," + y * 28 + "px)";
    }
    function release() {
      firstKey = undefined;
      held.clear();
      touch = undefined;
      move(0, 0);
    }
    function steer(tap?: string) {
      const down = (a: string, b: string) =>
        Number(a === tap || held.has(a) || held.has(b));
      move(
        down("d", "arrowright") - down("a", "arrowleft"),
        down("s", "arrowdown") - down("w", "arrowup"),
        !!tap,
      );
    }
    function key(e: KeyboardEvent) {
      if (e.type === "keydown" && ignoreShortcut(e)) return;
      const k = e.key.toLowerCase();
      if (e.type === "keydown" && !e.repeat) {
        if (k === "escape") onExit();
        if (k === "e") {
          const target = walker.nearby();
          if (target) onAction(target);
        }
      }
      if (!keys.includes(k)) return;
      if (e.type === "keyup" && !held.has(k)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.type === "keydown") held.add(k);
      else held.delete(k);
      // A quick press in Mouse mode can end before the first scene frame.
      const tap = k === firstKey && !held.size && !walker.phase;
      firstKey = undefined;
      steer(tap ? k : undefined);
    }
    function drag(e: PointerEvent) {
      if (e.type === "pointerdown" && touch === undefined) {
        release();
        touch = e.pointerId;
        pad.setPointerCapture(touch);
      }
      if (touch !== e.pointerId) return;
      const r = pad.getBoundingClientRect();
      const x = e.clientX - r.x - r.width / 2,
        y = e.clientY - r.y - r.height / 2;
      const length = Math.max(28, Math.hypot(x, y));
      move(x / length, y / length);
    }
    function end(e: PointerEvent) {
      if (e.pointerId === touch) release();
    }
    const unsubscribe = walker.onStopChange(setStop);
    if (initial) steer(held.size ? undefined : initial.tap);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    pad.addEventListener("pointerdown", drag);
    pad.addEventListener("pointermove", drag);
    pad.addEventListener("lostpointercapture", end);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      pad.removeEventListener("pointerdown", drag);
      pad.removeEventListener("pointermove", drag);
      pad.removeEventListener("lostpointercapture", end);
      release();
    };
  }, [walker, entryRef]);
  return (
    <>
      <div
        className={styles.stick}
        ref={stick}
        aria-label="Move character"
        role="group"
      >
        <span ref={knob} />
      </div>
      <div className={styles.walkAction}>
        {!moved && !strolled && (
          <>
            <span>WASD / ↑ ← ↓ → or click the floor</span>
            <em>Tap the floor to walk</em>
          </>
        )}
        {stop && (
          <button
            aria-label={
              stop === "lamp" ? "Toggle floor lamp" : "Enter " + stops[stop]
            }
            onClick={() => activate(stop)}
          >
            <kbd>E</kbd>
            {stop === "lamp" ? (
              <>
                <Lightbulb size={16} />
                {lit ? "Lamp off" : "Lamp on"}
              </>
            ) : (
              <>
                {stops[stop]}
                <ArrowUpRight size={16} />
              </>
            )}
          </button>
        )}
      </div>
    </>
  );
}

import { useCallback, useState } from "react";
import styles from "./console.module.css";

type Tag = { text: string; left: number; top: number };

const size = 10;
const margin = 12;

// Name whatever the pointer or keyboard focus is on. The labels printed on
// the cartridges and discs are too small to read from across the room.
export function useObjectTag() {
  const [tag, setTag] = useState<Tag | null>(null);
  const clear = useCallback(() => setTag(null), []);
  function show(stage: HTMLElement, target: EventTarget) {
    const element =
      target instanceof Element
        ? target.closest<HTMLElement>("[data-tag]")
        : null;
    if (!element) return setTag(null);
    const text = element.dataset.tag!;
    const frame = stage.getBoundingClientRect(),
      box = element.getBoundingClientRect();
    // Centre it on the part of the object that is on screen.
    const from = Math.max(box.left, frame.left),
      to = Math.min(box.right, frame.right);
    // The pixel font is monospaced, one em to a character.
    const half = (text.length * size) / 2 + 10 + margin;
    setTag({
      text,
      left: Math.max(
        half,
        Math.min(frame.width - half, (from + to) / 2 - frame.left),
      ),
      top: Math.max(76, box.top - frame.top - 8),
    });
  }
  return {
    tag,
    handlers: {
      onPointerOver: (event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType !== "touch" && !event.buttons)
          show(event.currentTarget, event.target);
      },
      onPointerLeave: clear,
      onPointerDownCapture: clear,
      onFocus: (event: React.FocusEvent<HTMLElement>) => {
        if (event.target.matches(":focus-visible"))
          show(event.currentTarget, event.target);
      },
      onBlur: clear,
    },
    clear,
  };
}

export function ObjectTag({ tag, font }: { tag: Tag; font: string }) {
  return (
    <div
      aria-hidden
      className={styles.tag}
      style={{ left: tag.left, top: tag.top, fontFamily: font, fontSize: size }}
    >
      {tag.text}
    </div>
  );
}

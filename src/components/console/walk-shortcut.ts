import { useEffectEvent, useLayoutEffect, type RefObject } from "react";

// The static page unmounts before the studio loads. Keep key state above
// both views so a release during the transition can't leave a key stuck.
export type WalkEntry = RefObject<{ held: Set<string>; tap: string } | null>;

export function ignoreShortcut(event: KeyboardEvent) {
  const el = event.target;
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    (el instanceof HTMLElement &&
      (el.isContentEditable ||
        el.closest('input, textarea, select, [role="textbox"]'))) ||
    document.querySelector("dialog[open], [aria-modal=true]")
  );
}

export function useWalkShortcut(
  entry: WalkEntry,
  enabled: boolean,
  start: () => void,
) {
  const onStart = useEffectEvent(start);
  useLayoutEffect(() => {
    if (!enabled) return;
    function key(event: KeyboardEvent) {
      const k = event.key.toLowerCase();
      if (!/^[wasd]$/.test(k)) return;
      if (event.type === "keyup") {
        entry.current?.held.delete(k);
        return;
      }
      if (event.repeat || ignoreShortcut(event)) return;
      event.preventDefault();
      const first = !entry.current;
      const input = (entry.current ??= { held: new Set<string>(), tap: k });
      input.held.add(k);
      input.tap = k;
      if (first) onStart();
    }
    function clear() {
      entry.current = null;
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [entry, enabled]);
}

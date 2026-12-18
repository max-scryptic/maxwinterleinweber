import type { Day } from "@/lib/github";

// Fold the calendar into two banks of seven streets. Newer weeks sit on
// the far bank so tall buildings don't hide the beginning of the year.
export function lots(days: Day[]) {
  const peak = Math.max(1, ...days.map((d) => d.count));
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const columns = Math.max(1, Math.ceil((days.length + offset) / 14));
  const split = Math.ceil(columns / 2);
  const buildings = days.map(({ count, level }, i) => {
    const week = Math.floor((i + offset) / 7),
      col = week % columns;
    const x = col - (columns - 1) / 2 + (col < split ? -0.8 : 0.8);
    const z = ((i + offset) % 7) - 3 + (week < columns ? 4.65 : -4.65);
    const strength = Math.sqrt(count / peak);
    return { x, z, level, height: 0.18 + strength * 6.8, strength };
  });
  return { buildings, columns, split };
}

export function timeline(days: Day[]) {
  const last = days.length - 1;
  const listeners = new Set<() => void>();
  let state = { index: last, playing: false, selected: null as number | null };
  function update(patch: Partial<typeof state>) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }
  return {
    days,
    last,
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    pick(i: number | null) {
      if (i !== state.selected) update({ selected: i });
    },
    seek(index: number) {
      update({ index, selected: null, playing: false });
    },
    toggle() {
      update({
        index: state.index === last ? 0 : state.index,
        playing: !state.playing,
        selected: null,
      });
    },
    advance(index: number) {
      update({ index: Math.min(last, index), playing: index < last });
    },
  };
}
export type Timeline = ReturnType<typeof timeline>;

import type { Day } from "@/lib/github";

export type Selection = { offset: number; day: string | null };
export const pageSize = 28;
export const base = {
  width: 7.2,
  depth: 6.6,
  top: 0.43,
  panelZ: 2.68,
  arrowX: 2.94,
};
export const rows = [-2.53, -1.34, 0.52, 1.71];
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export function dateLabel(day: Day) {
  return date.format(new Date(day.date)) + " " + day.date.slice(0, 4);
}
export function contributions(count: number) {
  return (
    count.toLocaleString("en-GB") +
    (count === 1 ? " contribution" : " contributions")
  );
}

// Four streets of seven plots each. Keep all pages on the same annual scale.
export function modelView(days: Day[], selection: Selection) {
  const limit = Math.max(0, days.length - pageSize);
  const offset = Math.min(limit, Math.max(0, selection.offset));
  const visible = days.slice(limit - offset, days.length - offset);
  const peak = Math.max(1, ...days.map((d) => d.count));
  const buildings = visible.map((day, i) => ({
    day,
    x: ((i % 7) - 3) * 0.94,
    z: rows[Math.floor(i / 7)],
    height: 0.12 + Math.sqrt(day.count / peak) * 1.27,
    seed: Math.round(Date.parse(day.date) / 86400000),
    label: dateLabel(day) + ", " + contributions(day.count),
  }));
  const first = visible[0],
    last = visible[visible.length - 1];
  return {
    offset,
    limit,
    buildings,
    range:
      first && last
        ? date.format(new Date(first.date)) + " – " + dateLabel(last)
        : "",
    total: days.reduce((sum, d) => sum + d.count, 0),
    selected: buildings.find((b) => b.day.date === selection.day),
  };
}

export type ModelView = ReturnType<typeof modelView>;
export type Building = ModelView["buildings"][number];

export function turnPage(model: ModelView, direction: 1 | -1): Selection {
  // The oldest page can overlap its neighbour to keep all 28 plots occupied.
  const next =
    direction === 1
      ? model.offset + pageSize
      : (Math.ceil(model.offset / pageSize) - 1) * pageSize;
  return { offset: Math.max(0, Math.min(model.limit, next)), day: null };
}

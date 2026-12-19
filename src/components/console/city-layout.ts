import type { Day } from "@/lib/github";
import type { skylineFrame } from "./views";

type Frame = ReturnType<typeof skylineFrame>;
export type Selection = { offset: number; day: string | null };
export const streetLevel = 2.42;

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

// Count back from the most recent date, keeping a selected day in view
// when the screen switches between a week and a fortnight.
export function streetView(days: Day[], frame: Frame, selection: Selection) {
  const { count, street, billboard } = frame;
  const limit = Math.max(0, days.length - count);
  let offset = Math.min(limit, Math.max(0, selection.offset));
  const active = days.findIndex((day) => day.date === selection.day);
  if (active >= 0) {
    const age = days.length - 1 - active;
    offset = Math.max(age - count + 1, Math.min(age, offset));
  }
  const visible = days.slice(Math.max(0, limit - offset), days.length - offset);
  const peak = Math.max(1, ...days.map((d) => d.count));
  const step = street / count;
  const buildings = visible.map((day, i) => {
    const strength = Math.sqrt(day.count / peak);
    const x = step * (i - (visible.length - 1) / 2);
    const width = step * 0.89;
    return {
      day,
      x,
      width,
      height: 1.1 + strength * 4.83,
      seed: Math.round(Date.parse(day.date) / 86400000),
      signX:
        Math.sign(x) *
        Math.min(Math.abs(x), Math.max(0, (street - billboard) / 2)),
      label: dateLabel(day) + ", " + contributions(day.count),
    };
  });
  const first = visible[0],
    last = visible[visible.length - 1];
  const range =
    first && last
      ? date.format(new Date(first.date)) + " – " + dateLabel(last)
      : "";
  return {
    frame,
    offset,
    limit,
    buildings,
    range,
    total: days.reduce((sum, d) => sum + d.count, 0),
    selected: buildings.find((b) => b.day.date === selection.day),
  };
}

export type Street = ReturnType<typeof streetView>;
export type Building = Street["buildings"][number];

export function turnPage(street: Street, direction: 1 | -1): Selection {
  // The oldest page may overlap its neighbour to keep the street full.
  const step = street.frame.count;
  const next =
    direction === 1
      ? street.offset + step
      : (Math.ceil(street.offset / step) - 1) * step;
  return {
    offset: Math.max(0, Math.min(street.limit, next)),
    day: null,
  };
}

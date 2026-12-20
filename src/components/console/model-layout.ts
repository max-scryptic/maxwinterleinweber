import type { Day } from "@/lib/github";
import type { calendarFrame } from "./views";

export type Selection = { offset: number; day: string | null };
type Frame = ReturnType<typeof calendarFrame>;
export const palette = ["#174457", "#0b8e8b", "#0cc391", "#42ec92", "#b6ff97"];

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const month = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
export function dateLabel(day: Day) {
  return date.format(new Date(day.date));
}
export function contributions(count: number) {
  return (
    count.toLocaleString("en-GB") +
    (count === 1 ? " contribution" : " contributions")
  );
}

// Columns are Sundays, including the Sunday before a partial first week.
// Using UTC dates also leaves any gaps in the feed genuinely unoccupied.
export function calendarRange(days: Day[], frame: Frame) {
  const first = days[0];
  const sunday = first
    ? Date.parse(first.date) - new Date(first.date).getUTCDay() * 86400000
    : 0;
  const slot = (day: Day) => (Date.parse(day.date) - sunday) / 86400000;
  const last = days[days.length - 1];
  const weeks = last ? Math.floor(slot(last) / 7) + 1 : 0;
  const columns = frame.compact ? 13 : frame.city ? 26 : Math.max(weeks, 1);
  const limit = Math.max(0, weeks - columns);
  return { days, frame, columns, limit, slot };
}
type Range = ReturnType<typeof calendarRange>;

// A date pinned on the full board should still be visible after a resize.
export function visibleOffset(
  { days, columns, limit, slot }: Range,
  selection: Selection,
) {
  const offset = Math.max(0, Math.min(selection.offset, limit));
  if (!limit || !selection.day) return offset;
  const selected = days.find((d) => d.date === selection.day);
  if (!selected) return offset;
  const week = Math.floor(slot(selected) / 7);
  return Math.max(limit - week, Math.min(offset, limit - week + columns - 1));
}

export function modelView(
  { days, frame, columns, limit, slot }: Range,
  offset: number,
) {
  const start = limit - offset;
  const step = frame.gridWidth / columns;
  const peak = Math.max(1, ...days.map((d) => d.count));
  const months: { name: string; column: number }[] = [];
  const cells = days.flatMap((day) => {
    const position = slot(day);
    const column = Math.floor(position / 7) - start;
    if (column < 0 || column >= columns) return [];
    const row = position % 7;
    const name = month.format(new Date(day.date));
    if ((!months.length || row === 0) && months.at(-1)?.name !== name) {
      if (months.length === 1 && column < 3) months.pop();
      months.push({ name, column });
    }
    const strength = Math.sqrt(day.count / peak);
    return [
      {
        day,
        column,
        row,
        x: frame.left + (column + 0.5) * step,
        z: (row - 3) * frame.rowStep,
        height: frame.city
          ? day.count
            ? 0.11 + ((frame.tallest - 0.11) * day.count) / peak
            : 0.025
          : frame.rowStep * (day.count ? 0.19 + strength * 0.73 : 0.06),
        label: dateLabel(day) + ", " + contributions(day.count),
      },
    ];
  });
  return {
    offset,
    columns,
    limit,
    frame,
    step,
    cells,
    months,
    total: days.reduce((sum, d) => sum + d.count, 0),
  };
}
export type ModelView = ReturnType<typeof modelView>;
export type Cell = ModelView["cells"][number];

export function turnPage(model: ModelView, direction: 1 | -1): Selection {
  // Align the last page with the oldest week without losing the way back.
  const next =
    direction === 1
      ? model.offset + model.columns
      : (Math.ceil(model.offset / model.columns) - 1) * model.columns;
  return { offset: Math.max(0, Math.min(model.limit, next)), day: null };
}

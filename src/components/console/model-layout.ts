import type { Day } from "@/lib/github";
import type { calendarFrame } from "./views";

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
export function modelView(days: Day[], frame: Frame) {
  const first = days[0];
  const sunday = first
    ? Date.parse(first.date) - new Date(first.date).getUTCDay() * 86400000
    : 0;
  const slot = (day: Day) => (Date.parse(day.date) - sunday) / 86400000;
  const last = days[days.length - 1];
  const weeks = last ? Math.floor(slot(last) / 7) + 1 : 0;
  const columns = Math.max(1, Math.ceil(weeks / frame.bands.length));
  const step = frame.gridWidth / columns;
  const peak = Math.max(1, ...days.map((d) => d.count));
  const months: { name: string; column: number; band: number }[] = [];
  const cells = days.map((day) => {
    const position = slot(day);
    const week = Math.floor(position / 7);
    const column = week % columns;
    const band = Math.floor(week / columns);
    const row = position % 7;
    const name = month.format(new Date(day.date));
    const previous = months.at(-1);
    if (previous?.band !== band || (row === 0 && previous.name !== name)) {
      if (previous?.band === band && column - previous.column < 3) months.pop();
      months.push({ name, column, band });
    }
    const strength = Math.sqrt(day.count / peak);
    return {
      day,
      band,
      column,
      row,
      x: frame.left + (column + 0.5) * step,
      z: frame.bands[band] + (row - 3) * frame.rowStep,
      height: frame.city
        ? day.count
          ? 0.11 + ((frame.tallest - 0.11) * day.count) / peak
          : 0.025
        : frame.rowStep * (day.count ? 0.19 + strength * 0.73 : 0.06),
      label: dateLabel(day) + ", " + contributions(day.count),
    };
  });
  return {
    columns,
    frame,
    step,
    cells,
    months,
    total: days.reduce((sum, d) => sum + d.count, 0),
  };
}
export type ModelView = ReturnType<typeof modelView>;
export type Cell = ModelView["cells"][number];

import { useSyncExternalStore } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { GITHUB_PROFILE, GITHUB_USER } from "@/lib/github";
import type { Timeline } from "./city-layout";
import styles from "./console.module.css";

const format = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function CityControls({ clock }: { clock: Timeline }) {
  const { index, playing, selected } = useSyncExternalStore(
    clock.subscribe,
    clock.get,
    clock.get,
  );
  const { days, last } = clock;
  const day = days[selected ?? index];
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const description = day
    ? format.format(new Date(day.date)) +
      " · " +
      day.count +
      " contribution" +
      (day.count === 1 ? "" : "s")
    : "";
  return (
    <>
      <div className={styles.cityTitle}>
        <a target="_blank" rel="noreferrer" href={GITHUB_PROFILE}>
          GitHub / @{GITHUB_USER} <ArrowUpRight size={16} />
        </a>
        <h2>
          {day
            ? total.toLocaleString("en") + " contributions"
            : "Open GitHub profile"}
        </h2>
        {day && <p>Drag to rotate · Tap a building</p>}
      </div>
      {day && (
        <div className={styles.timeline}>
          <button onClick={clock.toggle}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing
              ? "Pause time-lapse"
              : index === last
                ? "Time-lapse"
                : "Resume"}
          </button>
          <input
            type="range"
            min={0}
            max={last}
            value={index}
            aria-label="Time-lapse date"
            aria-valuetext={format.format(new Date(days[index].date))}
            onChange={(e) => clock.seek(e.currentTarget.valueAsNumber)}
          />
          <output>{description}</output>
        </div>
      )}
    </>
  );
}

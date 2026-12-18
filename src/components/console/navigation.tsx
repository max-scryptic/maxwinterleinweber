import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Camera,
  ChartNoAxesColumn,
  Monitor,
  Piano,
  UserRound,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Portrait } from "../portrait";
import { SocialLinks } from "../social-links";
import { Progress } from "../goals";
import type { Track } from "@/lib/music";
import { discPosition, type Layout, type Point } from "./placement";
import { projects } from "./projects";
import { maxAt, tripodAt, project, shot, type View } from "./views";
import styles from "./console.module.css";

const stations = [
  ["room", "Room", Armchair],
  ["about", "About", UserRound],
  ["activity", "GitHub", ChartNoAxesColumn],
  ["desk", "Desk", Monitor],
  ["videos", "Videos", Camera],
  ["piano", "Piano", Piano],
] as const;

type Navigate = (view: View) => void;

export function Navigation({ view, go }: { view: View; go: Navigate }) {
  return (
    <>
      <div className={styles.branding}>
        {view === "room" ? (
          <h1>Max Winter-Leinweber</h1>
        ) : (
          <button onClick={() => go("room")}>
            <ArrowLeft size={17} /> Back to room
          </button>
        )}
      </div>
      <nav className={styles.dock} aria-label="Studio navigation">
        {stations.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => go(id)}
            aria-current={view === id ? "location" : undefined}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}

export function PanHint({
  shift,
  extent,
  move,
}: {
  shift: number;
  extent: number;
  move: (x: number) => void;
}) {
  return (
    <div className={styles.pan}>
      <button
        aria-label="Look left"
        disabled={shift >= extent}
        onClick={() => move(Math.min(extent, shift + innerWidth * 0.7))}
      >
        <ChevronLeft size={17} />
      </button>
      <span>Drag to explore</span>
      <button
        aria-label="Look right"
        disabled={shift <= -extent}
        onClick={() => move(Math.max(-extent, shift - innerWidth * 0.7))}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
}

export type DeskSelection = { kind: "cartridge" | "cd"; index: number };

export function Hotspots({
  layout,
  pan,
  tracks,
  track,
  insert,
  go,
  highlight,
}: {
  layout: Layout;
  pan: number;
  tracks: Track[];
  track: number | null;
  insert: (selection: DeskSelection) => void;
  go: Navigate;
  highlight: (name: string | null) => void;
}) {
  const pose = shot("room", layout, pan);
  function place(point: Point, width: number, height: number, angle = 0) {
    const [x, y] = project(pose, point);
    return {
      left: layout.width / 2 + x,
      top: layout.height / 2 + y,
      width: width * pose.unit,
      height: height * pose.unit,
      transform: `translate(-50%, -50%) rotate(${angle}rad)`,
      "--label-angle": `${-angle}rad`,
    };
  }
  const areas = [
    [
      "activity",
      "GitHub activity",
      "window",
      place([-10, 7, -3.6], 25, 10, -0.14),
    ],
    ["desk", "Projects and music", "desk", place([0, 1.3, 2], 15, 9, -0.14)],
    ["piano", "Grand piano", "piano", place([18, 1, 7], 17.4, 12.4, -0.23)],
    [
      "videos",
      "YouTube channels",
      "videos",
      place([tripodAt[0], 0, tripodAt[2]], 5.2, 10.5),
    ],
    ["about", "About Max", "about", place([maxAt[0], 1, maxAt[2]], 4.6, 12.7)],
  ] as const;
  function glow(name: string) {
    return {
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType !== "touch") highlight(name);
      },
      onPointerLeave: () => highlight(null),
      onFocus: (e: React.FocusEvent) => {
        if (e.currentTarget.matches(":focus-visible")) highlight(name);
      },
      onBlur: () => highlight(null),
    };
  }
  function item(
    selection: DeskSelection,
    label: string,
    style: ReturnType<typeof place>,
  ) {
    // Avoid invisible tab stops in the part of the room outside the viewport.
    if (style.left < 0 || style.left > layout.width) return null;
    const name = selection.kind === "cd" ? "disc" : "cart";
    const object = name + "-" + selection.index;
    return (
      <button
        key={object}
        aria-label={label}
        style={style}
        {...glow(object)}
        onClick={() => insert(selection)}
      >
        <span>{label}</span>
      </button>
    );
  }
  return (
    <div className={styles.hotspots}>
      {areas.map(([id, label, name, style]) => (
        <button
          key={id}
          style={style}
          aria-label={label}
          {...glow(name)}
          onClick={() => go(id)}
        >
          <span>{label}</span>
        </button>
      ))}
      {projects.map(({ name }, index) => {
        const { at, scale, shelf, yaw } = layout.places[index];
        const angle = -Math.atan(
          Math.sin(pose.azimuth + yaw) * Math.sin(pose.pitch),
        );
        return item(
          { kind: "cartridge", index },
          "Insert " + name,
          place(at, 2 * scale, (shelf ? 1.8 : 1) * scale, angle),
        );
      })}
      {tracks.map(({ title }, index) =>
        index === track
          ? null
          : item(
              { kind: "cd", index },
              "Play " + title,
              place(discPosition(layout, index), 1.66, 0.77),
            ),
      )}
      <a
        style={place(layout.poster, 2.4, 3, -0.13)}
        href="https://www.scryptic.co.uk"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit Scryptic"
        {...glow("poster")}
      >
        <span>Visit Scryptic</span>
      </a>
    </div>
  );
}

function About() {
  const [inspect, setInspect] = useState(false);
  return (
    <section className={styles.about}>
      {inspect ? (
        <>
          <button
            className={styles.closeScan}
            onClick={() => setInspect(false)}
          >
            <X size={15} /> Close scans
          </button>
          <Portrait />
        </>
      ) : (
        <>
          <h2>
            Hey, I’m <em>Max</em>
          </h2>
          <p>
            Indie hacker, former electronic music producer, occasional YouTuber.
          </p>
          <SocialLinks />
          <button className={styles.action} onClick={() => setInspect(true)}>
            Explore scans
          </button>
        </>
      )}
    </section>
  );
}

export function Details({
  view,
  activity,
  videos,
  preview,
  scrub,
}: {
  view: View;
  activity: ReactNode;
  videos: ReactNode;
  preview: number | null;
  scrub: (value: number | null) => void;
}) {
  switch (view) {
    case "about":
      return <About />;
    case "activity":
      return (
        <section className={styles.activity} data-theme="dark">
          <h2>GitHub activity</h2>
          {activity}
        </section>
      );
    case "videos":
      return (
        <section className={styles.videos} data-theme="dark">
          <h2>YouTube channels</h2>
          {videos}
        </section>
      );
    case "piano":
      return (
        <section className={styles.savings} data-theme="dark">
          <h2>Steinway Model D</h2>
          <span>Drag to rotate</span>
          <Progress preview={preview} scrub={scrub} />
        </section>
      );
    default:
      return null;
  }
}

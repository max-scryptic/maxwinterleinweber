import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Tv,
  ChartNoAxesColumn,
  Monitor,
  Piano,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { Portrait } from "../portrait";
import { profiles } from "../social-links";
import { Progress } from "../goals";
import type { Track } from "@/lib/music";
import { discPosition, type Layout, type Point } from "./placement";
import { projects } from "./projects";
import {
  notePose,
  noteTilt,
  paperWidth,
  maxAt,
  television,
  project,
  shot,
  type View,
} from "./views";
import styles from "./console.module.css";

const stations = [
  ["room", "Room", Armchair],
  ["about", "About", UserRound],
  ["activity", "GitHub", ChartNoAxesColumn],
  ["desk", "Desk", Monitor],
  ["videos", "Videos", Tv],
  ["piano", "Piano", Piano],
] as const;

type Navigate = (view: View) => void;

export function Navigation({
  view,
  go,
  watching,
}: {
  view: View;
  go: Navigate;
  watching: boolean;
}) {
  return (
    <>
      <div className={styles.branding}>
        {view === "room" ? (
          <h1>Max Winter-Leinweber</h1>
        ) : (
          <button onClick={() => go(watching ? "videos" : "room")}>
            <ArrowLeft size={17} /> {watching ? "Channels" : "Back to room"}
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

export type DeskSelection = {
  kind: "cartridge" | "cd";
  index: number;
};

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
  const tv = place(television.at, 6.1, 4.2, -0.09);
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
      <button
        style={place(notePose(layout, false), 2.2, 2.6, -0.16)}
        {...glow("note")}
        aria-label="Read Max’s note"
        onClick={() => go("about")}
      >
        <span>About Max</span>
      </button>
      {tv.left + tv.width / 2 > 12 && (
        <button
          aria-label="YouTube TV"
          {...glow("tv")}
          style={tv}
          onClick={() => go("videos")}
        >
          <span>YouTube TV</span>
        </button>
      )}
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

function About({ layout }: { layout: Layout }) {
  const [inspect, setInspect] = useState(false);
  const pose = shot("about", layout);
  const [x, y] = project(pose, notePose(layout, true));
  if (inspect)
    return (
      <section className={styles.scans}>
        <button className={styles.closeScan} onClick={() => setInspect(false)}>
          <X size={15} /> Close scans
        </button>
        <Portrait />
      </section>
    );
  return (
    <section
      className={styles.note}
      style={{
        width: pose.unit * paperWidth,
        left: layout.width / 2 + x,
        top: layout.height / 2 + y,
        transform: "translate(-50%,-50%) rotate(" + noteTilt + "rad)",
      }}
    >
      <h2 className="sr-only">Max Winter-Leinweber</h2>
      <p className="sr-only">
        Indie hacker, former electronic music producer, occasional YouTuber.
      </p>
      <button aria-label="Explore scans" onClick={() => setInspect(true)} />
      <nav aria-label="Max’s social profiles">
        {profiles.map(({ platform, href }) => (
          <a
            key={platform}
            href={href}
            target="_blank"
            rel="noopener noreferrer me"
            aria-label={"Max on " + platform}
          />
        ))}
      </nav>
    </section>
  );
}

export function Details({
  layout,
  view,
  preview,
  scrub,
}: {
  layout: Layout;
  view: View;
  preview: number | null;
  scrub: (value: number | null) => void;
}) {
  switch (view) {
    case "about":
      return <About layout={layout} />;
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

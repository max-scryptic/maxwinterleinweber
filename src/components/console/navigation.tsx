import {
  ArrowLeft,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Tv,
  ChartNoAxesColumn,
  Monitor,
  Piano,
  UserRound,
} from "lucide-react";
import { FIGURES, OPENING_VIEW, VIEWS, type VersionId } from "@/lib/figure";
import { warm } from "@/lib/warm";
import { Spinner } from "../ui/spinner";
import { profiles } from "../social-links";
import { SavingsControl } from "./savings-control";
import type { Track } from "@/lib/music";
import { discPosition, type Layout, type Point } from "./placement";
import { projects } from "./projects";
import {
  backView,
  isScan,
  badgePin,
  badgeWidth,
  badgeAspect,
  profilePosition,
  profileWidth,
  isScore,
  note,
  pageHeight,
  pageWidth,
  scoreAt,
  scorePoint,
  type Shot,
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
  const back = backView(view, watching);
  const station =
    isScan(view) || view === "badge" ? "about" : isScore(view) ? "piano" : view;
  return (
    <>
      <div className={styles.branding}>
        {view === "room" ? (
          <h1>Max Winter-Leinweber</h1>
        ) : (
          <button onClick={() => go(back)}>
            <ArrowLeft size={17} />{" "}
            {watching
              ? "Back to channels"
              : back === "score"
                ? "Back to music"
                : back === "piano"
                  ? "Back to piano"
                  : isScan(view)
                    ? "Close scans"
                    : view === "badge"
                      ? "Back to Max"
                      : "Back to room"}
          </button>
        )}
      </div>
      <nav className={styles.dock} aria-label="Studio navigation">
        {stations.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => go(id)}
            aria-current={station === id ? "location" : undefined}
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
      <ScoreTarget pose={pose} layout={layout} go={go} highlight={highlight} />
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

// The sheet's apparent width changes as the camera orbits the grand.
function ScoreTarget({
  pose,
  layout,
  go,
  highlight,
}: {
  pose: Shot;
  layout: Layout;
  go: Navigate;
  highlight: (name: string | null) => void;
}) {
  const [x, y] = project(pose, scoreAt);
  const [ex, ey] = project(pose, scorePoint(pageWidth, 0));
  const angle = Math.atan2(ey - y, ex - x);
  return (
    <button
      className={styles.paperTarget}
      style={{
        left: layout.width / 2 + x,
        top: layout.height / 2 + y,
        width: Math.max(44, 2 * Math.hypot(ex - x, ey - y)),
        height: Math.max(44, pageHeight * pose.unit),
        rotate: angle + "rad",
      }}
      aria-label="Open sheet music"
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") highlight("sheet-music");
      }}
      onPointerLeave={() => highlight(null)}
      onFocus={() => highlight("sheet-music")}
      onBlur={() => highlight(null)}
      onClick={() => go("score")}
    >
      <span style={{ rotate: -angle + "rad" }}>Sheet music</span>
    </button>
  );
}

function ScorePages({
  layout,
  view,
  go,
  highlight,
}: {
  layout: Layout;
  view: View;
  go: Navigate;
  highlight: (name: string | null) => void;
}) {
  const pose = shot(view, layout);
  function target(x: number, y: number, width: number, height: number) {
    const [left, top] = project(pose, scorePoint(x, y));
    return {
      left: layout.width / 2 + left,
      top: layout.height / 2 + top,
      width: width * pose.unit,
      height: height * pose.unit,
    };
  }
  if (view !== "score")
    return (
      <button
        className={styles.paperTarget}
        style={target(
          view === "page-1" ? -pageWidth / 2 : pageWidth / 2,
          0,
          pageWidth,
          pageHeight,
        )}
        aria-label="Show both pages"
        onClick={() => go("score")}
      />
    );
  return (
    <section aria-label="Merry-Go-Round of Life from Howl’s Moving Castle by Joe Hisaishi">
      {([-1, 1] as const).map((side) => {
        const page = side === -1 ? "page-1" : "page-2";
        return (
          <button
            key={page}
            className={styles.paperTarget}
            style={target((side * pageWidth) / 2, 0, pageWidth, pageHeight)}
            aria-label={"Read page " + (side === -1 ? 1 : 2)}
            onFocus={() => highlight(page)}
            onBlur={() => highlight(null)}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") highlight(page);
            }}
            onPointerLeave={() => highlight(null)}
            onClick={() => go(page)}
          />
        );
      })}
      <button
        className={styles.paperTarget}
        style={{
          ...target(note.x, note.y, note.width, note.width / note.aspect),
          rotate: -note.rotation + "rad",
        }}
        aria-label="Read financial notes"
        onFocus={() => highlight("financial-note")}
        onBlur={() => highlight(null)}
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") highlight("financial-note");
        }}
        onPointerLeave={() => highlight(null)}
        onClick={() => go("savings")}
      />
    </section>
  );
}

function About({
  layout,
  go,
  highlight,
}: {
  layout: Layout;
  go: Navigate;
  highlight: (name: string | null) => void;
}) {
  const pose = shot("about", layout);
  const [x, y] = project(pose, badgePin);
  return (
    <button
      className={styles.flip}
      aria-label="Flip Max’s name badge"
      style={{
        width: pose.unit * badgeWidth,
        height: (pose.unit * badgeWidth) / badgeAspect,
        left: layout.width / 2 + x,
        top: layout.height / 2 + y,
      }}
      onClick={() => go("badge")}
      onPointerEnter={() => highlight("badge")}
      onPointerLeave={() => highlight(null)}
      onFocus={() => highlight("badge")}
      onBlur={() => highlight(null)}
    >
      <span>
        <RotateCw size={15} /> Flip badge
      </span>
    </button>
  );
}

function Profile({ layout, go }: { layout: Layout; go: Navigate }) {
  const pose = shot("badge", layout);
  const [x, y] = project(pose, profilePosition(layout));
  return (
    <section
      className={styles.profile}
      style={{
        width: pose.unit * profileWidth,
        aspectRatio: badgeAspect,
        left: layout.width / 2 + x,
        top: layout.height / 2 + y,
      }}
    >
      <h2 className="sr-only">Max Winter-Leinweber</h2>
      <p className="sr-only">
        Indie hacker, former electronic music producer, occasional YouTuber.
      </p>
      <button
        className={styles.returnBadge}
        aria-label="Flip badge back"
        onClick={() => go("about")}
      />
      <button
        className={styles.photo}
        aria-label="Explore scans"
        onClick={() => go(OPENING_VIEW)}
      />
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
  go,
  scan,
  selectScan,
  loading,
  highlight,
  layout,
  view,
  angle,
  preview,
  scrub,
}: {
  scan: VersionId;
  selectScan: (id: VersionId) => void;
  loading: boolean;
  go: Navigate;
  highlight: (name: string | null) => void;
  layout: Layout;
  view: View;
  angle: number;
  preview: number | null;
  scrub: (value: number | null) => void;
}) {
  if (isScan(view)) {
    const index = FIGURES.findIndex((item) => item.versions[0].id === scan);
    function arrow(step: number) {
      const next =
        FIGURES[(index + step + FIGURES.length) % FIGURES.length].versions[0];
      const Icon = step < 0 ? ChevronLeft : ChevronRight;
      return (
        <button
          aria-label={step < 0 ? "Previous scan" : "Next scan"}
          onPointerEnter={() => warm(next.url)}
          onFocus={() => warm(next.url)}
          onClick={() => selectScan(next.id)}
        >
          <Icon size={18} />
        </button>
      );
    }
    return (
      <nav aria-label="3D scans" className={styles.scans}>
        {arrow(-1)}
        <output aria-live="polite">
          {loading ? (
            <Spinner aria-label="Loading scan" />
          ) : (
            FIGURES[index].label
          )}
        </output>
        {arrow(1)}
        <span aria-hidden="true" />
        {VIEWS.map(({ id, label }) => (
          <button key={id} aria-pressed={view === id} onClick={() => go(id)}>
            {label}
          </button>
        ))}
      </nav>
    );
  }
  switch (view) {
    case "about":
      return <About layout={layout} go={go} highlight={highlight} />;
    case "badge":
      return <Profile layout={layout} go={go} />;
    case "piano":
      return (
        <ScoreTarget
          pose={shot(view, layout, 0, angle)}
          layout={layout}
          go={go}
          highlight={highlight}
        />
      );
    case "score":
    case "page-1":
    case "page-2":
      return (
        <ScorePages layout={layout} go={go} view={view} highlight={highlight} />
      );
    case "savings":
      return (
        <SavingsControl
          layout={layout}
          preview={preview}
          scrub={scrub}
          highlight={highlight}
        />
      );
    default:
      return null;
  }
}

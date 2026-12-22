import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Tv,
  Blocks,
  Sunset,
  Monitor,
  Piano,
  UserRound,
} from "lucide-react";
import { FIGURES, OPENING_VIEW, VIEWS, type VersionId } from "@/lib/figure";
import { useGLTF } from "@react-three/drei";
import { Spinner } from "../ui/spinner";
import { profiles } from "../social-links";
import { SavingsControl } from "./savings-control";
import type { Track } from "@/lib/music";
import {
  discPosition,
  mugAt,
  raise,
  type Layout,
  type Point,
} from "./placement";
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
  floorLamp,
  modelAt,
  calendarFrame,
  television,
  project,
  shot,
  type View,
} from "./views";
import styles from "./console.module.css";

const stations = [
  ["room", "Room", Armchair],
  ["about", "About", UserRound],
  ["window", "City", Sunset],
  ["desk", "Desk", Monitor],
  ["videos", "Videos", Tv],
  ["piano", "Piano", Piano],
  ["activity", "GitHub", Blocks],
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
    isScan(view) || view === "badge"
      ? "about"
      : isScore(view)
        ? "piano"
        : view === "player" || view === "mixer"
          ? "desk"
          : view;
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
              : back === "desk"
                ? "Back to desk"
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
  sip,
  go,
  highlight,
}: {
  layout: Layout;
  pan: number;
  sip: () => void;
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
    };
  }
  const areas = [
    [
      "window",
      "Look out over the city",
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
    tag = label,
  ) {
    // Avoid invisible tab stops in the part of the room outside the viewport.
    if (style.left < 0 || style.left > layout.width) return null;
    const name = selection.kind === "cd" ? "disc" : "cart";
    const object = name + "-" + selection.index;
    return (
      <button
        key={object}
        aria-label={label}
        data-tag={tag}
        data-fx={selection.kind === "cd" ? "none" : undefined}
        style={style}
        {...glow(object)}
        onClick={() => insert(selection)}
      />
    );
  }
  const mixer = place(layout.mixer, 2.15, 1.4);
  const mug = place(raise(mugAt(layout), 0.55), 1.4, 1.5);
  const tv = place(television.at, 6.1, 4.2, -0.09);
  return (
    <div className={styles.hotspots}>
      {areas.map(([id, label, name, style]) => (
        <button
          key={id}
          style={style}
          aria-label={label}
          data-tag={id === "window" ? "City" : label}
          {...glow(name)}
          onClick={() => go(id)}
        />
      ))}
      {mixer.left > 0 && mixer.left < layout.width && (
        <button
          aria-label="Audio mixer"
          data-tag="Audio mixer"
          {...glow("mixer")}
          style={mixer}
          onClick={() => go("mixer")}
        />
      )}
      <ScoreTarget pose={pose} layout={layout} go={go} highlight={highlight} />
      {tv.left + tv.width / 2 > 12 && (
        <button
          aria-label="YouTube TV"
          data-tag="YouTube TV"
          {...glow("tv")}
          style={tv}
          onClick={() => go("videos")}
        />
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
          name,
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
      {mug.left > 0 && mug.left < layout.width && (
        <button
          aria-label="Coffee. Give Max a sip"
          data-tag="Coffee"
          data-fx="none"
          {...glow("mug")}
          style={{
            ...mug,
            width: Math.max(26, mug.width),
            height: Math.max(26, mug.height),
          }}
          onClick={sip}
        />
      )}
      <a
        style={place(layout.poster, 2.4, 3, -0.13)}
        href="https://www.scryptic.co.uk"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit Scryptic"
        data-tag="Scryptic"
        {...glow("poster")}
      />
    </div>
  );
}

// Project the shade, stem and foot together so the space beside the stem
// stays available for dragging the room or clicking the piano.
export function FloorLampTarget({
  pose,
  layout,
  lit,
  toggle,
  highlight,
}: {
  pose: Shot;
  layout: Layout;
  lit: boolean;
  toggle: () => void;
  highlight: (name: string | null) => void;
}) {
  const [dx, dy] = project(pose, floorLamp);
  const x = layout.width / 2 + dx;
  const radius = Math.max(20, 2.23 * pose.unit);
  if (x + radius < 0 || x - radius > layout.width) return null;
  const rise = pose.unit * Math.cos(pose.pitch);
  const bottom =
    layout.height / 2 + dy + 1.65 * pose.unit * Math.sin(pose.pitch);
  const top =
    layout.height / 2 +
    dy -
    12.1 * rise -
    1.69 * pose.unit * Math.sin(pose.pitch);
  const shade = 8.79 * rise;
  const foot = (0.26 + 3.3 * Math.tan(pose.pitch)) * rise;
  const stem = Math.max(10, 0.34 * pose.unit);
  const side = [
    [0.8 * radius, bottom - top],
    [radius, shade],
    [stem, shade],
    [stem, foot],
    [radius * 0.8, foot],
    [radius * 0.8, 0],
  ];
  const outline = [
    ...side,
    ...side
      .slice()
      .reverse()
      .map(([x, y]) => [-x, y]),
  ]
    .map(([x, y]) => radius + x + "px " + (bottom - top - y) + "px")
    .join(",");
  return (
    <button
      aria-label="Floor lamp"
      data-tag="Floor lamp"
      data-fx="none"
      aria-pressed={lit}
      style={{
        position: "absolute",
        left: x - radius,
        top,
        width: radius * 2,
        height: bottom - top,
        clipPath: "polygon(" + outline + ")",
        cursor: "pointer",
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch" && !e.buttons) highlight("floor-lamp");
      }}
      onPointerLeave={() => highlight(null)}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) highlight("floor-lamp");
      }}
      onBlur={() => highlight(null)}
      onClick={toggle}
    />
  );
}

// The model is reachable from the room and while orbiting the piano.
// Use the projected box so a click beside a corner stays on the floor.
export function ModelTarget({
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
  const base = calendarFrame(layout, true);
  const corners = [
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [1, 1, 0],
    [-1, 1, 0],
    [-1, -1, 0],
  ].map(([dx, dz, dy]) => {
    const [x, y] = project(pose, [
      modelAt[0] +
        (dx *
          (dy
            ? base.width * base.roomScale
            : base.baseWidth * base.baseScale)) /
          2,
      modelAt[1] + dy * (base.top + base.tallest * base.roomScale),
      modelAt[2] +
        dz * (dy ? (base.depth * base.roomScale) / 2 : 1.45 * base.baseScale),
    ]);
    return [layout.width / 2 + x, layout.height / 2 + y];
  });
  const xs = corners.map(([x]) => x),
    ys = corners.map(([, y]) => y);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  if (left > layout.width || Math.max(...xs) < 0 || top > layout.height)
    return null;
  const polygon = corners
    .map(([x, y]) => x - left + "px " + (y - top) + "px")
    .join(",");
  return (
    <button
      aria-label="GitHub activity"
      data-tag="GitHub activity"
      style={{
        position: "absolute",
        left,
        top,
        width: Math.max(...xs) - left,
        height: Math.max(...ys) - top,
        clipPath: "polygon(" + polygon + ")",
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") highlight("maquette");
      }}
      onPointerLeave={() => highlight(null)}
      onFocus={() => highlight("maquette")}
      onBlur={() => highlight(null)}
      onClick={() => go("activity")}
    />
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
      data-tag="Sheet music"
      data-fx="paper"
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") highlight("sheet-music");
      }}
      onPointerLeave={() => highlight(null)}
      onFocus={() => highlight("sheet-music")}
      onBlur={() => highlight(null)}
      onClick={() => go("score")}
    />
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
        data-fx="paper"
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
            data-fx="paper"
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
        data-fx="paper"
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
    />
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
    return (
      <nav aria-label="3D scans" className={styles.scans}>
        {FIGURES.map(({ label, versions: [model] }) => (
          <button
            key={model.id}
            aria-pressed={model.id === scan}
            aria-label={label}
            onPointerEnter={() => useGLTF.preload(model.url)}
            onFocus={() => useGLTF.preload(model.url)}
            onClick={() => selectScan(model.id)}
          >
            <span
              className={loading && model.id === scan ? "invisible" : undefined}
            >
              {label}
            </span>
            {loading && model.id === scan && (
              <Spinner className="absolute" aria-label="Loading model" />
            )}
          </button>
        ))}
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

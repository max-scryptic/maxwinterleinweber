import type { ViewId as ScanView } from "@/lib/figure";
import type { Layout, Point } from "./placement";

// The desk top is y=0. Its 74 cm height sets the scale for every imported
// model and piece of furniture. The desk is flush against the back wall.
export const metre = 7;
export const floor = -5.2;
export const back = -3.6;
export const right = 31;
export const floorLamp: Point = [27.8, floor, 9.3];
export const maxAt: Point = [-11.45, floor, 10.65];
export type TvState =
  { mode: "off" | "channels" } | { mode: "watching"; video: number };

// Use one front-panel coordinate system for the casing, screen and controls.
export const television = { at: [-18.4, 0.7, 10.55] as Point, yaw: -0.13 };
export const tvSeat: Point = [
  television.at[0] + metre * Math.sin(television.yaw),
  floor,
  television.at[2] + metre * Math.cos(television.yaw),
];
export const tvGlass = { width: 5.6, height: 3.15, y: 0.34 };
export const tvKeyY = -1.8;
export const tvKeyHeight = 0.44;
export function tvTouchTarget(width: number, unit: number) {
  return {
    width: Math.max(40, (width + 0.09) * unit),
    height: Math.max(40, (tvKeyHeight + 0.14) * unit),
  };
}
export const tvKeys = [
  { id: "previous", x: -1.23, width: 0.78, label: "Previous" },
  { id: "next", x: -0.11, width: 0.78, label: "Next" },
  { id: "channel", x: 1.14, width: 1.14, label: "Open YouTube channel" },
  { id: "power", x: 2.46, width: 0.54, label: "Turn off TV" },
] as const;
// Faceplate coordinates relative to the CRT base.
export const cdPanel = { y: 0.29, z: 1.405 };
export const transports = [
  { id: "previous", x: 0.84, label: "Previous track" },
  { id: "play", x: 1.26, label: "Play music" },
  { id: "next", x: 1.68, label: "Next track" },
  { id: "eject", x: 2.14, label: "Eject CD" },
] as const;

export const grandAt: Point = [12, floor + 0.025, 12.2];
export const grandYaw = -1.02;

export type View =
  | ScanView
  | "room"
  | "about"
  | "badge"
  | "window"
  | "activity"
  | "desk"
  | "player"
  | "mixer"
  | "videos"
  | "piano"
  | "score"
  | "page-1"
  | "page-2"
  | "savings";

export function isScore(view: View) {
  return (
    view === "score" ||
    view === "page-1" ||
    view === "page-2" ||
    view === "savings"
  );
}
export function isScan(view: View): view is ScanView {
  return view === "torso" || view === "full" || view === "head";
}

export function backView(view: View, watching: boolean): View {
  if (watching) return "videos";
  if (view === "player" || view === "mixer") return "desk";
  if (isScan(view)) return "badge";
  if (view === "score") return "piano";
  if (isScore(view)) return "score";
  return view === "badge" ? "about" : "room";
}

export type Shot = {
  focus: Point;
  azimuth: number;
  pitch: number;
  unit: number;
  // Camera shift in screen pixels, positive towards the right and down.
  dx: number;
  dy: number;
};

export const roomWidth = 54;
// Leave the full turning circle in front of the grand, including the
// diagonal of the expanded projection as it turns edge-on.
export const modelAt: Point = [19.35, floor, 25.8];
export const walkSpace = {
  start: maxAt,
  tv: television.at,
  tvYaw: television.yaw,
  tvSeat,
  grandAt,
  grandYaw,
  metre,
  lens: modelAt,
  lamp: floorLamp,
};

// Coordinates relative to the projector. The calendar tilts towards the
// viewer while the skyline sits horizontally over the lens.
export const projectionPitch = 0.48;
export const waistHeight = metre * 0.96;
export function projectionPose(compact: boolean, skyline: number, spin = 0) {
  const gridTop = compact ? 6.12 : 6.25;
  return {
    yaw: skyline * ((compact ? 0.15 : 0.19) + spin),
    tilt: (1 - skyline) * (Math.PI / 2 - projectionPitch),
    top: gridTop + skyline * (waistHeight - gridTop),
  };
}

export function calendarFrame({ width: w, height: h }: Layout, city = false) {
  const compact = w / h < 1.05;
  const width = compact ? 7.65 : 16;
  const gridWidth = width - (city ? 0.62 : 1.3);
  const rowStep = compact ? 0.27 : 0.33;
  // Wrap weeks into two bands on a phone. Leave a gutter for month names.
  const spacing = 7 * rowStep + (compact ? 0.73 : 0);
  const bands = compact ? [-spacing / 2, spacing / 2] : [0];
  const depth = spacing + 7 * rowStep * (bands.length - 1) + 1.4;
  return {
    compact,
    city,
    width,
    gridWidth,
    rowStep,
    bands,
    depth,
    header: compact ? 11.1 : 12.0,
    headerWidth: compact ? 8.55 : 13.75,
    baseWidth: compact ? 7.2 : 9.2,
    baseScale: compact ? 1.17 : 1.1,
    roomScale: compact ? 0.76 : 0.56,
    ...projectionPose(compact, Number(city)),
    left: -gridWidth / 2 + (city ? 0 : 0.32),
    tallest: compact ? 1.82 : 1.97,
    panelZ: 1.14,
    panelY: 0.53,
    switchX: compact ? 2.6 : 3.4,
    arrowX: compact ? 2.1 : 2.9,
    readoutX: compact ? -0.9 : -1.04,
    readoutWidth: compact ? 3.13 : 4.78,
    switchWidth: compact ? 1.48 : 1.74,
  };
}
// Heights measured parallel to the glass, relative to the floor at the lens.
export function hologramPoint(
  frame: ReturnType<typeof calendarFrame>,
  x: number,
  y: number,
  z: number,
): Point {
  const { yaw, tilt } = frame;
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [
    modelAt[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
    floor + frame.top + y * Math.cos(tilt) - depth * Math.sin(tilt),
    modelAt[2] + y * Math.sin(tilt) + depth * Math.cos(tilt),
  ];
}

export function studioWindow(l: Layout) {
  const left = -25;
  const end = l.compact ? 1.46 : 2.52;
  return { left, end, paneWidth: (end - left) / 5 };
}
// The window stays in the room. Pan along the glass on narrow screens.
export const windowFramePitch = 0.51;
export function windowFrame({ width, height }: Layout) {
  const pitch = windowFramePitch;
  const top = height * 0.035;
  const bottom = height < 540 ? 55 : width <= 850 ? 116 : 83;
  const unit = Math.max(18, (height - top - bottom) / (12.4 * Math.cos(pitch)));
  const span = width / unit;
  return {
    pitch,
    unit,
    dy: (top - bottom) / 2,
    travel: Math.max(0, (25 - span) / 2),
  };
}

// Position on the left breast pocket of the standing scan.
export const badgePin: Point = [maxAt[0] + 0.43, 3.98, maxAt[2] + 1.045];
export const badgeWidth = 0.64;
export const profileWidth = 6.5;
export const badgeAspect = 1000 / 640;
const tallAbout = (l: Layout) => l.width / l.height < 1.12;
export function profilePosition(l: Layout): Point {
  return tallAbout(l) ? [maxAt[0], 2.68, 13.5] : [maxAt[0] + 5.25, 4.25, 13.5];
}

// Both the rack and the close-up camera face along the keyboard.
export const scoreAt: Point = [13.16, 3.32, 11.67];
export const scoreTilt = 0.26;
export const pageWidth = 2.38;
export const pageHeight = (pageWidth * 4) / 3;
export const note = {
  x: 1.51,
  y: -0.77,
  width: 1.98,
  aspect: 1.65,
  rotation: -0.085,
};

export function scorePoint(x: number, y: number, z = 0): Point {
  const depth = z * Math.cos(scoreTilt) - y * Math.sin(scoreTilt);
  return [
    scoreAt[0] + x * Math.cos(grandYaw) + depth * Math.sin(grandYaw),
    scoreAt[1] + y * Math.cos(scoreTilt) + z * Math.sin(scoreTilt),
    scoreAt[2] - x * Math.sin(grandYaw) + depth * Math.cos(grandYaw),
  ];
}

// The lifted paper sits beside the instrument on wide screens and above it
// on phones. The paper mesh and its slider share these screen coordinates.
export function savingsFrame({ width: w, height: h }: Layout) {
  const stacked = w < h * 1.16;
  const width = stacked
    ? Math.min(w * 0.86, h * 0.48, 510)
    : Math.min(w * 0.39, h * 0.82, 540);
  const height = width / note.aspect;
  const reserve = (stacked ? height : width) + 26;
  return {
    width,
    height,
    stacked,
    reserve,
    x: stacked ? w / 2 : w * 0.042 + width / 2,
    y: stacked ? (h < 540 ? 60 : 88) + height / 2 : h * 0.46,
    rotation: 0.055,
  };
}

export function markerPoint(layout: Layout, fraction: number) {
  const { x, y, width, height, rotation } = savingsFrame(layout);
  const u = (fraction - 0.5) * width * 0.84;
  const v = height * 0.14;
  return [
    x + u * Math.cos(rotation) + v * Math.sin(rotation),
    y - u * Math.sin(rotation) + v * Math.cos(rotation),
  ];
}

export function shot(view: View, l: Layout, pan = 0, angle = 0): Shot {
  const { width: w, height: h } = l;
  const space = Math.max(180, h - (h < 540 ? 90 : 144));
  const tvSpace = Math.max(155, h - (h < 540 ? 115 : w <= 850 ? 216 : 174));
  const tvShift = w <= 850 && h >= 540 ? -26 : 0;
  const wide = Math.min(
    Math.max(w / roomWidth, Math.min(w / 19, space / 28)),
    space / 22,
  );
  switch (view) {
    case "room":
      return {
        focus: [4.35, 1.45, 6.5],
        azimuth: 0.36,
        pitch: 0.39,
        unit: wide * 0.915,
        dx: pan,
        dy: 0,
      };
    case "mixer":
      return {
        focus: [l.mixer[0], l.mixer[1] + 0.15 * l.mixerScale, l.mixer[2]],
        // Look under the shelf, square to the faders.
        azimuth: -l.mixerYaw,
        pitch: 0.83,
        unit: Math.min(w / 3.18, space / 2.38) / l.mixerScale,
        dx: 0,
        dy: h < 540 ? 0 : -14,
      };
    case "player":
      return {
        focus: [
          l.monitor[0] + (w < 650 ? 1 : 0.55),
          cdPanel.y,
          l.monitor[2] + cdPanel.z,
        ],
        azimuth: 0,
        pitch: 0.58,
        unit: Math.min(w / (w < 650 ? 3.12 : 4.22), space / 1.25),
        dx: 0,
        dy: 0,
      };
    case "desk": {
      const x = l.offset / Math.cos(l.azimuth);
      return {
        focus: [
          x,
          (l.center - x * Math.sin(l.azimuth) * Math.sin(l.pitch)) /
            Math.cos(l.pitch),
          0,
        ],
        azimuth: l.azimuth,
        pitch: l.pitch,
        unit: l.unit,
        dx: 0,
        dy: 0,
      };
    }
    case "head":
    case "torso":
    case "full": {
      // Leave space below the model for the lens controls and the room picker.
      const top = h < 540 ? 42 : 74;
      const bottom = h < 540 ? 108 : w <= 850 ? 186 : 152;
      const [height, width, center] = {
        full: [13.6, 6.1, 1.1],
        torso: [7.45, 5.25, 4.12],
        head: [3.25, 3.4, 6.15],
      }[view];
      return {
        focus: [maxAt[0], center, maxAt[2]],
        azimuth: 0.18,
        pitch: view === "full" ? 0.08 : 0,
        unit: Math.min(w / width, Math.max(124, h - top - bottom) / height),
        dx: 0,
        dy: (top - bottom) / 2,
      };
    }
    case "about":
    case "badge": {
      const tall = tallAbout(l);
      const available = Math.max(
        180,
        h - (h < 540 ? 106 : w <= 850 ? 203 : 162),
      );
      const dy = w <= 850 && h >= 540 ? -24 : -6;
      if (view === "about")
        return {
          focus: [maxAt[0], 4.95, maxAt[2]],
          azimuth: 0.18,
          pitch: 0,
          unit: Math.min(w / 4.45, available / 5.45),
          dx: 0,
          dy,
        };
      return {
        focus: [maxAt[0] + (tall ? 0 : 3.35), 4.12, maxAt[2]],
        azimuth: 0,
        pitch: 0,
        unit: tall
          ? Math.min(w / 7.15, available / 7.4)
          : Math.min(w / 11.1, available / 7.1),
        dx: 0,
        dy,
      };
    }
    case "window": {
      const { pitch, unit, dy, travel } = windowFrame(l);
      return {
        focus: [-11.6 + Math.max(-travel, Math.min(travel, angle)), 6.8, back],
        azimuth: 0,
        pitch,
        unit,
        dx: 0,
        dy,
      };
    }
    case "activity": {
      const top = h < 540 ? 51 : 78;
      const bottom = h < 540 ? 60 : w <= 850 ? 126 : 92;
      const frame = calendarFrame(l);
      const center = (frame.header + (frame.compact ? 0.38 : 0.04)) / 2;
      return {
        focus: [
          modelAt[0],
          floor + center / Math.cos(projectionPitch),
          modelAt[2],
        ],
        azimuth: 0,
        pitch: projectionPitch,
        unit: Math.min(
          w / (Math.hypot(frame.width, frame.depth) + 0.55),
          Math.max(130, h - top - bottom) /
            (frame.header + (frame.compact ? 2.18 : 1.84)),
        ),
        dx: 0,
        dy: (top - bottom) / 2,
      };
    }
    case "videos":
      return {
        focus: television.at,
        azimuth: -television.yaw,
        pitch: 0,
        unit: Math.min(w / 6.58, tvSpace / 4.68),
        dx: 0,
        dy: tvShift,
      };
    case "score":
    case "page-1":
    case "page-2": {
      const side = view === "score" ? 0 : view === "page-1" ? -1 : 1;
      const above = h < 540 ? 54 : 73;
      const below = h < 540 ? 58 : w <= 850 ? 128 : 94;
      return {
        focus: scorePoint((side * pageWidth) / 2, 0),
        azimuth: -grandYaw,
        pitch: scoreTilt,
        unit: Math.min(
          w / (pageWidth * (side ? 1.12 : 2.28)),
          (h - above - below) / (pageHeight + (side ? 0.15 : 0.5)),
        ),
        dx: 0,
        dy: (above - below) / 2,
      };
    }
    case "savings":
    case "piano": {
      const paper = view === "savings" ? savingsFrame(l) : null;
      const pose: Shot = {
        focus: [18, 0, 7],
        azimuth: 0.55 + angle,
        pitch: 0.35,
        unit: 1,
        dx: 0,
        dy: 0,
      };
      // Fit the bench, raised lid and lamp as the viewer rotates.
      const left = Math.min(
        project(pose, [7, floor, 9])[0],
        project(pose, [10, 0, 7])[0],
      );
      const top = Math.min(
        project(pose, [21, 8, 6])[1],
        project(pose, [27.8, 7, 9.3])[1],
      );
      const rightEdge = Math.max(
        project(pose, floorLamp)[0] + 2.23,
        project(pose, [28, 0, 3])[0],
        project(pose, [19, 0, 14.6])[0],
      );
      const bottom = project(pose, [8, floor, 16.9])[1];
      const aside = paper && !paper.stacked ? paper.reserve : 0;
      const above = (h < 540 ? 52 : 72) + (paper?.stacked ? paper.reserve : 0);
      const below = h < 540 ? 55 : w <= 850 ? 126 : 94;
      pose.unit = Math.min(
        (w - aside) / (rightEdge - left + 1.65),
        Math.max(130, h - above - below) / (bottom - top + 1.6),
      );
      pose.dx = (aside - (left + rightEdge) * pose.unit) / 2;
      pose.dy = (above - below - (top + bottom) * pose.unit) / 2;
      return pose;
    }
  }
}

// The view and its accessible targets use the same orthographic basis.
export function project(pose: Shot, [x, y, z]: Point) {
  const {
    azimuth: a,
    pitch: b,
    unit,
    focus: [cx, cy, cz],
  } = pose;
  const dx = x - cx,
    dy = y - cy,
    dz = z - cz;
  return [
    pose.dx + unit * (dx * Math.cos(a) + dz * Math.sin(a)),
    pose.dy -
      unit *
        (dy * Math.cos(b) +
          Math.sin(b) * (dx * Math.sin(a) - dz * Math.cos(a))),
  ];
}

// The point at height y under a position on screen, undoing project().
export function groundPoint(pose: Shot, px: number, py: number, y: number) {
  const { azimuth: a, pitch: b, unit, focus } = pose;
  const across = (px - pose.dx) / unit;
  const away =
    ((pose.dy - py) / unit - (y - focus[1]) * Math.cos(b)) / Math.sin(b);
  return [
    focus[0] + across * Math.cos(a) + away * Math.sin(a),
    focus[2] + across * Math.sin(a) - away * Math.cos(a),
  ] as const;
}

export function between(a: Shot, b: Shot, t: number): Shot {
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    focus: [
      mix(a.focus[0], b.focus[0]),
      mix(a.focus[1], b.focus[1]),
      mix(a.focus[2], b.focus[2]),
    ],
    pitch: mix(a.pitch, b.pitch),
    azimuth: mix(a.azimuth, b.azimuth),
    unit: a.unit * (b.unit / a.unit) ** t,
    dx: mix(a.dx, b.dx),
    dy: mix(a.dy, b.dy),
  };
}

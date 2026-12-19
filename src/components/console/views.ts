import type { Layout, Point } from "./placement";

// The desk top is y=0. Its 74 cm height sets the scale for every imported
// model and piece of furniture. The desk is flush against the back wall.
export const metre = 7;
export const floor = -5.2;
export const back = -3.6;
export const right = 31;
export const maxAt: Point = [-12.1, floor, 9.2];
export type TvState =
  { mode: "off" | "channels" } | { mode: "watching"; video: number };

// Use one front-panel coordinate system for the casing, screen and controls.
export const television = { at: [-18.4, 0.7, 10.55] as Point, yaw: -0.13 };
export const tvGlass = { width: 5.6, height: 3.15, y: 0.34 };
export const tvKeyY = -1.71;
export const tvKeys = [
  { id: "previous", x: -1.23, width: 0.96, label: "Previous" },
  { id: "next", x: -0.11, width: 0.96, label: "Next" },
  { id: "channel", x: 1.14, width: 1.28, label: "Open YouTube channel" },
  { id: "power", x: 2.46, width: 0.68, label: "Turn off TV" },
] as const;
export const grandAt: Point = [12, floor + 0.025, 12.2];
export const grandYaw = -1.02;

export type View =
  "room" | "about" | "badge" | "activity" | "desk" | "videos" | "piano";
export type Shot = {
  focus: Point;
  azimuth: number;
  pitch: number;
  unit: number;
  // Camera shift in screen pixels, positive towards the right and down.
  dx: number;
  dy: number;
};

export const roomWidth = 50;
export function studioWindow(l: Layout) {
  const left = -25;
  const end = l.compact ? 1.46 : 2.52;
  return { left, end, paneWidth: (end - left) / 5 };
}
// Position on the left breast pocket of the standing scan.
export const badgePin: Point = [maxAt[0] + 0.78, 3.98, maxAt[2] + 1.07];
export const badgeWidth = 0.98;
export const profileWidth = 6.5;
export const badgeAspect = 1000 / 640;
const tallAbout = (l: Layout) => l.width / l.height < 1.12;
export function profilePosition(l: Layout): Point {
  return tallAbout(l) ? [maxAt[0], 2.68, 13.5] : [maxAt[0] + 5.25, 4.25, 13.5];
}

// The board shares the back wall with the record shelves. Keep the slider
// and the physical magnet on the same line at every camera angle.
export function pianoBoard(l: Layout) {
  const portrait = l.width < l.height;
  const width = portrait ? 18.8 : 15.6;
  const center: Point = portrait
    ? [18.8, 9.35, back + 0.42]
    : [15.5, 8.2, back + 0.42];
  return { center, width, height: width / 2, portrait };
}

export function magnetPoint(l: Layout, fraction: number): Point {
  const {
    center: [x, y, z],
    width,
    height,
  } = pianoBoard(l);
  return [x + width * (fraction - 0.5) * 0.84, y - height * 0.16, z + 0.24];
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
        focus: [4.5, 1.4, 6],
        azimuth: 0.36,
        pitch: 0.39,
        unit: wide,
        dx: pan,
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
    case "activity": {
      const { left, paneWidth } = studioWindow(l);
      return {
        // Centre the lens in the second pane, above the TV aerial.
        focus: [left + 1.5 * paneWidth, 7.95, back],
        azimuth: 0,
        pitch: 0,
        unit: Math.max(w, h) / 4.2,
        dx: 0,
        dy: 0,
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
    case "piano": {
      const {
        center: [x, y, z],
        width,
        height,
        portrait,
      } = pianoBoard(l);
      const pose: Shot = {
        focus: [18, 0, 7],
        azimuth: (portrait ? 0.32 : 0.38) + angle,
        pitch: 0.35,
        unit: 1,
        dx: 0,
        dy: 0,
      };
      // Fit the board, piano tail and nearest end of the bench together.
      const left = project(pose, [x - width / 2, y, z])[0];
      const [boardRight, top] = project(pose, [
        x + width / 2,
        y + height / 2,
        z,
      ]);
      const rightEdge = Math.max(
        boardRight,
        project(pose, [28, 0, 3])[0],
        project(pose, [19, 0, 14.6])[0],
      );
      const bottom = project(pose, [8, floor, 16.9])[1];
      const above = h < 540 ? 52 : 72;
      const below = h < 540 ? 55 : w <= 850 ? 126 : 94;
      pose.unit = Math.min(
        w / (rightEdge - left + 1.65),
        Math.max(130, h - above - below) / (bottom - top + 1.6),
      );
      pose.dx = (-(left + rightEdge) * pose.unit) / 2;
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

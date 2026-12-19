import type { Layout, Point } from "./placement";

// The desk top is y=0. Its 74 cm height sets the scale for every imported
// model and piece of furniture. The desk is flush against the back wall.
export const metre = 7;
export const floor = -5.2;
export const back = -3.6;
export const right = 31;
export const maxAt: Point = [-12.1, floor, 9.2];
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

export type View = "room" | "about" | "activity" | "desk" | "videos" | "piano";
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
export const paperWidth = 5.4;
export const noteTilt = 0.04;
const tallAbout = (l: Layout) => l.width / l.height < 1.02;
export function notePose(l: Layout, open: boolean): Point {
  if (!open) return [-6.3, -2.63, (l.compact ? 8.85 : 7.95) + 0.26];
  return tallAbout(l) ? [maxAt[0], 0.92, 12.8] : [-6.82, 3.9, 12.8];
}

export function shot(view: View, l: Layout, pan = 0): Shot {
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
    case "about": {
      const tall = tallAbout(l);
      const available = Math.max(
        180,
        h - (h < 540 ? 102 : w <= 850 ? 203 : 150),
      );
      return {
        focus: tall ? [maxAt[0], 2.55, maxAt[2]] : [-9.5, 3.95, maxAt[2]],
        azimuth: 0,
        pitch: 0,
        unit: tall
          ? Math.min(w / 6.05, available / 10.5)
          : Math.min(w / 11.6, available / 7.95),
        dx: 0,
        dy: w <= 850 && h >= 540 ? -24 : 0,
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
    case "piano":
      return {
        focus: [18, 0.7, 7],
        azimuth: 0.38,
        pitch: 0.46,
        unit: Math.min(w / 24, Math.max(150, space - 128) / 18.7),
        dx: 0,
        dy: -68,
      };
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

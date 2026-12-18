import type { Layout, Point } from "./placement";

// The desk top is y=0. Its 74 cm height sets the scale for every imported
// model and piece of furniture. The desk is flush against the back wall.
export const metre = 7;
export const floor = -5.2;
export const back = -3.6;
export const right = 31;
export const maxAt: Point = [-12.1, floor, 9.2];
export const tripodAt: Point = [-18, floor, 6.5];
export const grandAt: Point = [12, floor + 0.025, 12.2];
export const grandYaw = -1.02;
export const windowAt: Point = [-10, 6.4, back];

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

export function shot(view: View, l: Layout, pan = 0): Shot {
  const { width: w, height: h } = l;
  const portrait = w < 720 || w / h < 1;
  const space = Math.max(180, h - (h < 540 ? 90 : 144));
  const fit = (width: number, height: number) =>
    Math.min(w / width, space / height);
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
      return {
        focus: [maxAt[0], 1, maxAt[2]],
        azimuth: 0.13,
        pitch: 0.12,
        unit: Math.min(
          w / 9,
          (portrait ? Math.max(160, space - 205) : space) / 13.4,
        ),
        dx: portrait ? 0 : -w * 0.19,
        dy: portrait ? -104 : 0,
      };
    case "activity":
      return {
        focus: windowAt,
        azimuth: 0.04,
        pitch: 0.025,
        unit: Math.max(w / 10, h / 7),
        dx: 0,
        dy: 0,
      };
    case "videos":
      return {
        focus: [tripodAt[0], 2, tripodAt[2]],
        azimuth: 0.14,
        pitch: 0.23,
        unit: fit(11, portrait ? 13 : 10),
        dx: portrait ? 0 : -w * 0.22,
        dy: portrait ? -h * 0.2 : 0,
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

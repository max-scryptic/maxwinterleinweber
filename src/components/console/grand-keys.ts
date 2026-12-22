import type { Point } from "./placement";
import { grandAt, grandYaw, metre, project, type Shot } from "./views.ts";

// The keyboard in scripts/grand-piano.py, in metres from the grand's origin.
// Z runs towards the player. Keys are numbered as MIDI notes, A0 to C8.
export const lowest = 21;
export const highest = 108;
const pitch = 0.0238;
const front = 0.002;
const depth = 0.17;
const whiteTop = 0.733;
const sharpTop = 0.7615;
const sharpFront = -0.0705;
const sharpWidth = 0.0129;
const edge = 26 * pitch;

export function isSharp(midi: number) {
  return [1, 3, 6, 8, 10].includes(midi % 12);
}

const whites: number[] = [];
const sharps: { midi: number; x: number }[] = [];
for (let midi = lowest; midi <= highest; midi++) {
  if (isSharp(midi)) sharps.push({ midi, x: whites.length * pitch - edge });
  else whites.push(midi);
}

// The visible part of a key: the front of a white key, all of a black one.
export function keyShape(midi: number): { at: Point; size: Point } {
  if (isSharp(midi)) {
    const { x } = sharps.find((key) => key.midi === midi)!;
    return {
      at: [x, sharpTop, -0.119],
      size: [sharpWidth + 0.001, 0.003, 0.098],
    };
  }
  const x = (whites.indexOf(midi) + 0.5) * pitch - edge;
  return { at: [x, whiteTop, -0.034], size: [pitch - 0.002, 0.003, 0.071] };
}

export function grandPoint(x: number, y: number, z: number): Point {
  const c = Math.cos(grandYaw),
    s = Math.sin(grandYaw);
  return [
    grandAt[0] + metre * (x * c + z * s),
    grandAt[1] + metre * y,
    grandAt[2] + metre * (z * c - x * s),
  ];
}

// Corners on screen, relative to its centre. The lip in front of the keys is
// included, since the whole keyboard is only a few pixels deep on a phone.
export function keyboardOutline(pose: Shot, lip: number) {
  return [
    [-edge, -depth],
    [edge, -depth],
    [edge, front + lip],
    [-edge, front + lip],
  ].map(([x, z]) => project(pose, grandPoint(x, whiteTop, z)));
}

// Undo the orthographic projection onto the plane of the key tops.
function unproject(pose: Shot, px: number, py: number, top: number) {
  const [ox, oy] = project(pose, grandPoint(0, top, 0));
  const [ax, ay] = project(pose, grandPoint(1, top, 0));
  const [bx, by] = project(pose, grandPoint(0, top, 1));
  const ux = ax - ox,
    uy = ay - oy,
    vx = bx - ox,
    vy = by - oy;
  const det = ux * vy - uy * vx;
  const dx = px - ox,
    dy = py - oy;
  return [(dx * vy - dy * vx) / det, (ux * dy - uy * dx) / det];
}

// The key under a point on screen. Black keys stand proud of the white ones,
// so they are tested first and on their own plane.
export function keyAt(pose: Shot, px: number, py: number) {
  const [sx, sz] = unproject(pose, px, py, sharpTop);
  if (sz < sharpFront && sz > -depth) {
    const key = sharps.find(({ x }) => Math.abs(x - sx) < sharpWidth / 2);
    if (key) return key.midi;
  }
  const [x] = unproject(pose, px, py, whiteTop);
  const index = Math.floor((x + edge) / pitch);
  return whites[Math.max(0, Math.min(whites.length - 1, index))];
}

// A fast slide jumps several keys between pointer events. Fill in the ones
// it passed over, keeping to the colour it landed on.
export function slideKeys(from: number, to: number) {
  const step = Math.sign(to - from);
  const keys: number[] = [];
  for (let midi = from + step; step && midi !== to; midi += step)
    if (isSharp(midi) === isSharp(to)) keys.push(midi);
  if (step) keys.push(to);
  return keys;
}

export type Point = [number, number, number];
export type CartridgePose = {
  at: Point;
  yaw: number;
  tilt: number;
  scale: number;
  shelf?: boolean;
};

export const speakerYaw = -0.48;
export const speakerSize: Point = [1.59, 2.53, 1.44];
export const mixerSize: Point = [2.85, 0.4, 2.09];

// The positions stay put between visits, so an item can be found again.
function loose(
  x: number,
  z: number,
  yaw: number,
  scale = 0.87,
  base = 0,
): CartridgePose {
  return { at: [x, base + 0.154 * scale, z], yaw, tilt: -Math.PI / 2, scale };
}

export function arrangement(width: number, height: number) {
  const usable = Math.max(120, height - (height < 540 ? 92 : 148));
  const compact = width / usable < 1.12;
  const azimuth = compact ? 0.39 : 0.55;
  const pitch = compact ? 0.62 : 0.5;
  const unit = compact
    ? Math.min(width / 11.6, usable / 12.9)
    : Math.min(width / 16.4, usable / 11.73);
  const center = compact ? 0.94 : 1.35;
  const offset = compact ? 0.26 : 0.08;
  const monitor: Point = [-0.64, 0.57, -0.84];
  const deck: Point = compact ? [0.34, 0, 2.55] : [1.05, 0, 2.6];
  const shelfX = compact ? 4.48 : 6.62;
  const shelfZ = compact ? 0.76 : 0.46;
  const shelf: CartridgePose = {
    at: [shelfX - 0.88, 3.33, shelfZ + 0.1],
    yaw: -1.3,
    tilt: -0.05,
    scale: 0.84,
    shelf: true,
  };
  const places: CartridgePose[] = compact
    ? [
        loose(-4.69, 1.88, -0.8),
        shelf,
        loose(-2.72, 4.49, 0.36, 0.88, 0.04),
        loose(2.66, 3.62, -0.35),
        loose(0.05, 6.45, -0.86),
        loose(-4.6, 6.72, -0.46, 0.8),
      ]
    : [
        loose(-4.79, 0.39, -0.9, 0.94),
        shelf,
        loose(-5.9, 4.78, 0.31, 0.94, 0.04),
        loose(4.54, 2.53, -0.13, 0.92),
        loose(-0.38, 5.71, -1.13, 0.95),
        loose(3.43, 5.37, -0.63, 0.85, 0.055),
      ];
  const poster: Point = compact ? [2.77, 4.59, -3.47] : [4.34, 4.22, -3.47];
  const speaker: Point = [compact ? 3.19 : 3.77, 1.27, -1.28];
  const keyboard: Point = compact ? [-2.3, 0.15, 2.61] : [-2.42, 0.24, 2.96];
  const mixerScale = compact ? 0.6 : 0.67;
  const mixer: Point = [
    compact ? 2.72 : 5.24,
    mixerScale * 0.25,
    compact ? 1.02 : 0.45,
  ];
  const lamp: Point = compact ? [-4.28, 1.86, -1.65] : [-4.52, 1.86, -1.72];
  const headphones: Point = compact ? [2.51, 0.31, 6.68] : [-3.48, 0.31, 5.1];
  const windowPane: Point = compact ? [-2.95, 5.37, -4.1] : [-4.49, 3.84, -4.1];
  const discs: Point[] = compact
    ? [
        [-5.08, 0.12, 4.36],
        [-2.03, 0.08, 7.7],
        [0.55, 0.08, 4.65],
      ]
    : [
        [-6.38, 0.11, 2.22],
        [-2.48, 0.11, 6.94],
        [1.76, 0.09, 4.85],
      ];
  const drive: Point = [monitor[0] - 1.33, 0.32, monitor[2] + 1.31];
  return {
    drive,
    discs,
    windowPane,
    headphones,
    width,
    height,
    unit,
    center,
    offset,
    azimuth,
    pitch,
    compact,
    monitor,
    deck,
    places,
    shelfX,
    shelfZ,
    poster,
    speaker,
    keyboard,
    mixer,
    mixerScale,
    lamp,
  };
}

export type Layout = ReturnType<typeof arrangement>;

// Project the object centres onto the same orthographic plane as the Three camera.
export function target(
  layout: Layout,
  [x, y, z]: Point,
  width: number,
  height: number,
  rotation = 0,
) {
  const { unit, azimuth, pitch, offset, center } = layout;
  const right = Math.cos(azimuth) * x + Math.sin(azimuth) * z;
  const up =
    Math.cos(pitch) * y +
    Math.sin(pitch) * (Math.sin(azimuth) * x - Math.cos(azimuth) * z);
  return {
    left: layout.width / 2 + (right - offset) * unit,
    top: layout.height / 2 + (center - up) * unit,
    width: Math.max(28, width * unit),
    height: Math.max(28, height * unit),
    transform: "translate(-50%,-50%) rotate(" + rotation + "rad)",
  };
}

export function cartTarget(layout: Layout, place: CartridgePose) {
  const delta = layout.azimuth + place.yaw;
  return target(
    layout,
    place.at,
    place.scale * 2.04,
    place.scale * (place.shelf ? 1.85 : 1.24),
    -Math.atan(Math.sin(delta) * Math.sin(layout.pitch)),
  );
}

// One chromatic octave. The array index is the semitone above middle C.
// Half positions sit between white keys, except at E/F and B/C.
export const pianoKeys = (
  [
    ["C", 0],
    ["C sharp", 0.5],
    ["D", 1],
    ["D sharp", 1.5],
    ["E", 2],
    ["F", 3],
    ["F sharp", 3.5],
    ["G", 4],
    ["G sharp", 4.5],
    ["A", 5],
    ["A sharp", 5.5],
    ["B", 6],
    ["High C", 7],
  ] as const
).map(([name, position]) => {
  const sharp = !Number.isInteger(position);
  return {
    name,
    sharp,
    x: (position - 3.5) * 0.44,
    y: sharp ? 0.28 : 0.17,
    z: sharp ? -0.08 : 0.18,
    size: (sharp ? [0.232, 0.156, 0.71] : [0.41, 0.14, 1.21]) as Point,
  };
});

export function keyTarget(layout: Layout, i: number) {
  const [x, y, z] = layout.keyboard;
  const scale = layout.compact ? 0.62 : 1;
  const key = pianoKeys[i];
  const [width, height, depth] = key.size;
  const center: Point = [
    x + (Math.cos(0.12) * key.x - Math.sin(0.12) * key.z) * scale,
    y + (key.y + height / 2) * scale,
    z + (Math.sin(0.12) * key.x + Math.cos(0.12) * key.z) * scale,
  ];
  // Project both axes of the key top. The shorter raised keys get first
  // pick where they overlap the white keys at the back of the keyboard.
  const angle = layout.azimuth - 0.12;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    tilt = Math.sin(layout.pitch);
  const { left, top } = target(layout, center, width, depth);
  return {
    left,
    top,
    width: (width + 0.03) * scale * layout.unit,
    height: (depth + 0.1) * scale * layout.unit,
    transform: `translate(-50%, -50%) matrix(${c}, ${-s * tilt}, ${s}, ${c * tilt}, 0, 0)`,
    zIndex: key.sharp ? 1 : 0,
  };
}

export function discPosition(layout: Layout, index: number): Point {
  return layout.discs[index % layout.discs.length];
}

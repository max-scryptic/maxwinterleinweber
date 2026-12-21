import { BoxGeometry, BufferAttribute, BufferGeometry, Color } from "three";
import { palette, type ModelView } from "./model-layout";

// Batch the entire projected city into one draw, including windows, setbacks
// and antennae. A building's highest point always encodes the daily count.
const cube = new BoxGeometry().toNonIndexed();
const pos = cube.getAttribute("position");
const normal = cube.getAttribute("normal");
export function towers({ cells, step, frame }: ModelView) {
  const vertices: number[] = [];
  const colors: number[] = [];
  const size = Math.min(step, frame.rowStep) * (frame.city ? 0.79 : 0.84);
  for (const { x, z, day, height, row, column } of cells) {
    const roof = new Color(palette[day.level]);
    const seed = row * 31 + column * 17;
    function block(
      bottom: number,
      top: number,
      width: number,
      pigment: Color,
      lit = false,
    ) {
      for (let i = 0; i < pos.count; i++) {
        vertices.push(
          x + pos.getX(i) * width,
          bottom + (pos.getY(i) + 0.5) * (top - bottom),
          z + pos.getZ(i) * width,
        );
        const wall = normal.getX(i) ? 0.12 : 0.28;
        const shade =
          normal.getY(i) > 0 || lit ? 1 : wall * (pos.getY(i) > 0 ? 1 : 0.45);
        colors.push(pigment.r * shade, pigment.g * shade, pigment.b * shade);
      }
    }
    if (!frame.city || !day.count) {
      block(0, height, size, roof);
      continue;
    }
    const beacon = roof.clone().lerp(new Color("#dcffff"), 0.5);
    const stepped = height > size * 1.8 && seed % 3 !== 1;
    const mast = stepped && seed % 2 === 0;
    const cap = stepped ? height * 0.81 : height;
    block(0, cap, size, roof);
    block(cap - 0.02, cap, size * 1.015, roof, true);
    if (stepped) {
      const peak = mast ? height * 0.91 : height;
      block(cap, peak, size * 0.62, roof);
      block(peak - 0.021, peak, size * 0.64, beacon, true);
      if (mast) block(peak, height, 0.017, beacon, true);
    }
    // Light all four facades for a full spin. Occasional dark windows break up the bands.
    for (let level = 1; level * 0.084 < cap - 0.055; level++) {
      for (let lane = 0; lane < 3; lane++) {
        if ((seed + level * 13 + lane * 7) % 11 < 3) continue;
        const a = (lane - 1.32) * size * 0.269;
        const b = a + size * (seed % 4 === 0 ? 0.26 : 0.16);
        const y = level * 0.084;
        const edge = size / 2 + 0.002;
        for (const face of [0, 1, 2, 3]) {
          const shade = (seed + level * 7 + lane + face) % 4 ? 0.52 : 1;
          for (const [u, v] of [
            [a, y],
            [b, y],
            [b, y + 0.031],
            [a, y],
            [b, y + 0.031],
            [a, y + 0.031],
          ]) {
            if (face === 0) vertices.push(x + u, v, z + edge);
            else if (face === 1) vertices.push(x - edge, v, z + u);
            else if (face === 2) vertices.push(x - u, v, z - edge);
            else vertices.push(x + edge, v, z - u);
            colors.push(roof.r * shade, roof.g * shade, roof.b * shade);
          }
        }
      }
    }
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(vertices), 3),
  );
  mesh.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  return mesh;
}

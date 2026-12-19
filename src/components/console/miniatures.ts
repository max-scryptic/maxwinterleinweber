import { BoxGeometry, BufferAttribute, BufferGeometry, Color } from "three";
import { palette, type ModelView } from "./model-layout";

// A single draw for the full contribution graph. The roof always matches
// the legend, while the shaded walls and windows are visible from the room.
const cube = new BoxGeometry().toNonIndexed();
export function towers({ cells, step, frame }: ModelView) {
  const position = cube.getAttribute("position");
  const normal = cube.getAttribute("normal");
  const vertices: number[] = [];
  const colors: number[] = [];
  const light = new Color("#ffdd91");
  const size = Math.min(step, frame.rowStep) * 0.84;
  for (const { x, z, day, height } of cells) {
    const roof = new Color(palette[day.level]);
    for (let i = 0; i < position.count; i++) {
      vertices.push(
        x + position.getX(i) * size,
        (position.getY(i) + 0.5) * height,
        z + position.getZ(i) * size,
      );
      const shade = normal.getY(i) > 0 ? 1 : normal.getX(i) ? 0.48 : 0.63;
      colors.push(roof.r * shade, roof.g * shade, roof.b * shade);
    }
    if (day.count && height > frame.rowStep * 0.45) {
      const front = z + size / 2 + 0.001;
      for (let col = 0; col < 3; col++) {
        const left = x + (col - 1.24) * size * 0.26;
        const right = left + size * 0.12,
          y = height * 0.68,
          top = y + size * 0.096;
        vertices.push(
          left,
          y,
          front,
          right,
          y,
          front,
          right,
          top,
          front,
          left,
          y,
          front,
          right,
          top,
          front,
          left,
          top,
          front,
        );
        for (let i = 0; i < 6; i++) colors.push(light.r, light.g, light.b);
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

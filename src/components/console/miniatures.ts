import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
} from "three";
import { rows, type Building } from "./model-layout";

// Bake each landmark into a single coloured mesh. This keeps the little
// windows, trees and bridge rails out of the room's draw-call budget.
const cube = new BoxGeometry().toNonIndexed().getAttribute("position");
const drum = new CylinderGeometry(0.5, 0.5, 1, 16)
  .toNonIndexed()
  .getAttribute("position");
const canopy = new DodecahedronGeometry(0.5).getAttribute("position");
class Parts {
  vertices: number[] = [];
  colors: number[] = [];
  add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: string,
    shape = cube,
  ) {
    const tint = new Color(paint);
    for (let i = 0; i < shape.count; i++) {
      this.vertices.push(
        x + w * shape.getX(i),
        y + h * shape.getY(i),
        z + d * shape.getZ(i),
      );
      this.colors.push(tint.r, tint.g, tint.b);
    }
  }
  finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(this.vertices), 3),
    );
    geometry.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(this.colors), 3),
    );
    geometry.computeVertexNormals();
    return geometry;
  }
}

const cream = "#fff1cb",
  brass = "#dc9a4d",
  ink = "#2d494f";
export function landmark({
  height: h,
  seed,
  day,
}: Pick<Building, "height" | "seed" | "day">) {
  const p = new Parts();
  const style = seed % 6;
  const glass = [
    "#498486",
    "#397988",
    "#48546f",
    "#597584",
    "#39505d",
    "#9f5440",
  ][style];
  const w = [0.53, 0.48, 0.46, 0.54, 0.39, 0.48][style];
  p.add(0, 0.029, 0, 0.75, 0.058, 0.72, "#e3ce9f");
  p.add(0, 0.072, 0, 0.64, 0.038, 0.61, cream);
  if (!day.count) {
    p.add(0, 0.103, 0, 0.48, 0.034, 0.46, "#85ac76");
    p.add(0, 0.132, 0, 0.28, 0.025, 0.28, cream, drum);
    p.add(0, 0.147, 0, 0.22, 0.016, 0.22, "#49a9bc", drum);
    return p.finish();
  }
  const stories = Math.max(1, Math.round((h - 0.1) / 0.126));
  const step = (h - 0.1) / stories;
  if (style === 1) {
    // A round glass tower with a rooftop garden.
    p.add(0, h / 2, 0, w, h, w, glass, drum);
    for (let i = 1; i <= stories; i++)
      p.add(0, 0.1 + i * step, 0, w + 0.065, 0.03, w + 0.065, cream, drum);
    p.add(0, h + 0.02, 0, w - 0.044, 0.022, w - 0.044, "#73a36e", drum);
    p.add(-0.05, h + 0.05, -0.03, 0.18, 0.07, 0.18, cream, drum);
  } else if (style === 4) {
    // Recessed glass ribbons between tall limestone fins.
    for (let side = -1; side <= 1; side++) {
      const height = h * (side === 0 ? 1 : 0.68);
      p.add(side * 0.166, height / 2, 0, 0.168, height, 0.35, cream);
      p.add(side * 0.166, height / 2, 0, 0.099, height - 0.056, 0.375, glass);
    }
    p.add(0, h + 0.04, 0, 0.11, 0.1, 0.21, brass);
    p.add(0, h + 0.136, 0, 0.022, 0.19, 0.022, cream);
  } else if (style === 5) {
    // Brick workshops with dark windows and a pair of skylights.
    p.add(0, h / 2, 0, w, h, 0.44, glass);
    for (let i = 0; i < stories; i++)
      for (const x of [-0.15, 0, 0.15])
        p.add(
          x,
          0.1 + (i + 0.44) * step,
          0,
          0.088,
          step * 0.58,
          0.455,
          (i + seed) % 3 ? "#354558" : "#ffcc79",
        );
    p.add(0, h, 0, w + 0.055, 0.04, 0.49, cream);
    for (const x of [-0.113, 0.113])
      p.add(x, h + 0.041, 0, 0.138, 0.05, 0.32, "#507683");
  } else {
    const setback = (i: number) =>
      style === 0 && i >= stories * 0.65
        ? 0.66
        : style === 2 && i > 0
          ? 0.78
          : 1;
    for (let i = 0; i < stories; i++) {
      const width = w * setback(i),
        depth = 0.435 * setback(i);
      const y = 0.09 + i * step;
      p.add(0, y + step / 2, 0, width, step, depth, glass);
      p.add(0, y + step - 0.012, 0, width + 0.052, 0.024, depth + 0.052, cream);
      if (style === 3)
        for (const dir of [-1, 1])
          p.add(
            dir * width * 0.42,
            y + step / 2,
            0,
            0.041,
            step,
            depth + 0.04,
            cream,
          );
      if ((i + seed) % 3 === 0)
        p.add(
          width * 0.2,
          y + step * 0.44,
          depth * 0.5,
          0.065,
          step * 0.5,
          0.006,
          "#ffcb68",
        );
    }
    const roof = setback(stories - 1);
    p.add(
      0,
      h,
      0,
      w * 0.84 * roof,
      0.022,
      0.35 * roof,
      style === 3 ? "#81ab74" : "#d5b379",
    );
    p.add(-w * 0.13, h + 0.04, -0.055, w * 0.43 * roof, 0.08, 0.165, cream);
    if (style === 2)
      p.add(w * 0.48, h * 0.32, 0.04, 0.165, h * 0.64, 0.36, cream);
    if (h > 0.98) p.add(-0.064, h + 0.145, -0.07, 0.017, 0.21, 0.017, brass);
  }
  return p.finish();
}

export function district() {
  const p = new Parts();
  function tree(x: number, z: number, i: number) {
    const h = 0.17 + (i % 4) * 0.042;
    p.add(x, h * 0.35, z, 0.025, h * 0.7, 0.025, "#795238");
    p.add(
      x,
      h * 0.82,
      z,
      0.15,
      h * 0.78,
      0.16,
      ["#487561", "#84aa61", "#d28943", "#527d54", "#88a573"][i % 5],
      canopy,
    );
  }
  // Two banks of a canal with quays, a pair of footbridges and a launch.
  p.add(0, 0.006, -0.41, 6.91, 0.012, 0.88, "#379ca8");
  for (let i = 0; i < 65; i++)
    p.add(
      ((i * 0.841) % 6.56) - 3.29,
      0.014,
      ((i * 0.289) % 0.64) - 0.73,
      0.05 + 0.05 * (i % 3),
      0.004,
      0.012,
      i % 2 ? "#91dad2" : "#308899",
    );
  for (const z of [-0.851, 0.031]) {
    p.add(0, 0.032, z, 6.91, 0.063, 0.12, cream);
    for (let i = 0; i < 20; i++) {
      const x = (i - 9.5) * 0.34;
      if (Math.abs(Math.abs(x) - 1.41) > 0.2) tree(x, z, i);
    }
  }
  for (const x of [-1.41, 1.41]) {
    for (let i = -4; i <= 4; i++) {
      const y = 0.15 - i * i * 0.004;
      p.add(x, y, -0.41 + i * 0.109, 0.29, 0.048, 0.11, "#edb663");
      for (const side of [-1, 1])
        p.add(
          x + side * 0.14,
          y + 0.04,
          -0.41 + i * 0.109,
          0.018,
          0.082,
          0.11,
          "#9b4a36",
        );
    }
  }
  for (const x of [-2.49, 0.44, 2.63]) {
    const z = x < 0 ? -0.59 : -0.25;
    p.add(x, 0.046, z, 0.35, 0.061, 0.125, cream);
    p.add(x - 0.02, 0.091, z, 0.18, 0.043, 0.093, ink);
    p.add(x - 0.02, 0.118, z, 0.18, 0.015, 0.093, "#eb8560");
  }
  for (const z of [-1.935, 1.115]) {
    for (let i = 0; i < 36; i++)
      p.add((i - 17.5) * 0.187, 0.012, z, 0.088, 0.006, 0.012, cream);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.26 + (z > 0 ? -0.16 : 0.34);
      const side = z + (i % 2 ? -0.056 : 0.056);
      p.add(
        x,
        0.045,
        side,
        0.157,
        0.061,
        0.072,
        [brass, cream, "#cf5731", ink, cream][i],
      );
      p.add(x, 0.081, side, 0.089, 0.028, 0.059, ink);
    }
  }
  rows.forEach((z, r) => {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.94;
      p.add(x, 0.008, z, 0.81, 0.016, 0.92, "#98ac76");
      p.add(x, 0.018, z, 0.77, 0.025, 0.75, cream);
      tree(x - 0.31, z + 0.28, i + r);
      tree(x + 0.32, z - 0.27, i + r + 1);
    }
    for (const x of [-3.34, 3.34]) {
      p.add(x, 0.018, z, 0.19, 0.036, 0.93, "#7e945f");
      for (let i = 0; i < 3; i++) tree(x, z + 0.29 * (i - 1), i + r);
    }
  });
  return p.finish();
}

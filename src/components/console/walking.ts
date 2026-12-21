import type { Layout } from "./placement";
import type { Shot, walkSpace } from "./views";

export const stops = {
  videos: "Videos",
  window: "City",
  desk: "Desk",
  piano: "Piano",
  activity: "GitHub",
  lamp: "Floor lamp",
};
export type Stop = keyof typeof stops;

// One controller shared by the input overlay and the demand-rendered scene.
// Only a change of nearby destination needs a React render.
export class Walker {
  x: number;
  z: number;
  private floor: number;
  private lensX: number;
  private obstacles: number[][];
  constructor({ start, tv, lens, lamp }: typeof walkSpace) {
    [this.x, this.floor, this.z] = start;
    this.lensX = lens[0];
    // Walk along the front of the instruments and through the aisle between
    // the TV and desk. Footprints include clearance for shoulders and strides.
    const [tvX, , tvZ] = tv;
    const [lensX, , lensZ] = lens;
    const [lampX, , lampZ] = lamp;
    this.obstacles = [
      [-27, tvX + 5.5, -4, tvZ + 2.7], // TV and record crate
      [-10, 9, -4, 11], // desk
      [-5, 3.8, 7, 15.9], // swivel chair
      [5, 25.9, -4, 18.6], // grand and bench
      [lensX - 7.2, lensX + 7.2, lensZ - 3.8, lensZ + 3.8],
      [lampX - 4, 31, -4, lampZ + 4],
    ];
  }
  clearFloor(x: number, z: number) {
    return (
      x >= -24 &&
      x <= 28 &&
      z >= 0 &&
      z <= 34 &&
      !this.obstacles.some(
        ([left, right, back, front]) =>
          x > left && x < right && z > back && z < front,
      )
    );
  }

  nearby(x = this.x, z = this.z): Stop | null {
    if (x <= -10 && z < 5) return "window";
    if (x < -12 && z < 19) return "videos";
    if (x > 24 && z < 18) return "lamp";
    if (x > this.lensX - 10 && z >= 21 && z < 33) return "activity";
    if (x > 4 && z < 23) return "piano";
    if (x >= -12 && x <= 4 && z < 19) return "desk";
    return null;
  }

  yaw = -0.27;
  horizontal = 0;
  vertical = 0;
  phase = 0;
  stride = 0;
  private wake?: () => void;
  private changed?: (stop: Stop | null) => void;
  onMove(wake: () => void) {
    this.wake = wake;
    return () => {
      this.wake = undefined;
    };
  }
  onStopChange(changed: (stop: Stop | null) => void) {
    this.changed = changed;
    return () => {
      this.changed = undefined;
    };
  }
  move(x: number, y: number) {
    this.horizontal = x;
    this.vertical = y;
    this.wake?.();
  }

  follow(l: Layout): Shot {
    return {
      focus: [this.x, this.floor + 6.45, this.z - 2.3],
      azimuth,
      pitch: 0.53,
      unit: Math.min(l.width / 19, l.height / 25),
      dx: 0,
      dy: 0,
    };
  }

  // Convert screen directions to the camera's ground axes. Resolve one axis
  // at a time so holding a diagonal slides along the edge of a piece of furniture.
  step(dt: number) {
    const speed =
      (10 * Math.min(dt, 0.075)) /
      Math.max(1, Math.hypot(this.horizontal, this.vertical));
    const dx =
      speed *
      (this.horizontal * Math.cos(azimuth) - this.vertical * Math.sin(azimuth));
    const dz =
      speed *
      (this.horizontal * Math.sin(azimuth) + this.vertical * Math.cos(azimuth));
    const x = this.x,
      z = this.z;
    if (this.clearFloor(x + dx, z)) this.x += dx;
    if (this.clearFloor(this.x, z + dz)) this.z += dz;
    const dist = Math.hypot(this.x - x, this.z - z);
    if (dist > 0) {
      const turn = Math.atan2(this.x - x, this.z - z) - this.yaw;
      this.yaw +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 15);
      this.phase += (dist * Math.PI) / 4.5;
      const stop = this.nearby();
      if (stop !== this.nearby(x, z)) this.changed?.(stop);
    }
    this.stride = Math.max(
      0,
      Math.min(1, this.stride + (dist > 0 ? 1 : -1) * dt * 8),
    );
    return dist > 0 || this.stride > 0;
  }
}
const azimuth = 0.28;

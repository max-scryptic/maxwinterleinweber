import type { Layout } from "./placement";
import type { Shot, View, walkSpace } from "./views";

export const stops = {
  videos: "Videos",
  window: "City",
  desk: "Desk",
  piano: "Piano",
  activity: "GitHub",
  lamp: "Floor lamp",
};
export type Stop = keyof typeof stops;

type Point2 = [number, number];
type Arrival = { at: Point2; yaw: number; duration?: number };
export const chair = { x: -0.6, z: 11.4, yaw: 0.38 };
const deskStop: Arrival = {
  at: [chair.x - 4.45, chair.z],
  yaw: -Math.PI / 2,
  duration: 1.85,
};
// Forward distance from the front of the keyboard, in room units.
const pulled = 6.65,
  playing = 3.85,
  aisle = 3.35,
  end = 4.65;
function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function interval(a: number, b: number, lo: number, hi: number) {
  if (a === b) return a > lo && a < hi ? [0, 1] : [1, 0];
  const start = (lo - a) / (b - a),
    end = (hi - a) / (b - a);
  return a < b ? [start, end] : [end, start];
}

// One controller shared by the input overlay and the demand-rendered scene.
// Only a change of nearby destination needs a React render.
export class Walker {
  x: number;
  z: number;
  private floor: number;
  private lensX: number;
  private obstacles: number[][];
  private destinations: Partial<Record<View, Arrival>>;
  private piano: Arrival;
  private videos: Arrival;
  private byBench: (side: number, depth: number) => Point2;
  private benchRest: number;
  constructor({
    start,
    tv,
    tvYaw,
    lens,
    lamp,
    grandAt,
    grandYaw,
    metre,
  }: typeof walkSpace) {
    [this.x, this.floor, this.z] = start;
    this.lensX = lens[0];
    // Walk along the front of the instruments and through the aisle between
    // the TV and desk. Footprints include clearance for shoulders and strides.
    const [tvX, , tvZ] = tv;
    const [lensX, , lensZ] = lens;
    const [lampX, , lampZ] = lamp;
    const c = Math.cos(grandYaw),
      s = Math.sin(grandYaw);
    this.byBench = (side, depth) => [
      grandAt[0] + side * c + depth * s,
      grandAt[2] - side * s + depth * c,
    ];
    this.benchRest = 0.445 * metre;
    this.piano = {
      at: this.byBench(end, pulled),
      yaw: grandYaw + Math.PI,
      duration: 3.35,
    };
    this.videos = {
      at: [tvX + metre * Math.sin(tvYaw), tvZ + metre * Math.cos(tvYaw)],
      yaw: tvYaw + Math.PI,
      duration: 1.95,
    };
    this.destinations = {
      desk: deskStop,
      player: deskStop,
      window: { at: [-11.45, 1.2], yaw: Math.PI },
      videos: this.videos,
      piano: this.piano,
      score: this.piano,
      "page-1": this.piano,
      "page-2": this.piano,
      savings: this.piano,
      activity: { at: [lensX, lensZ + 6.15], yaw: Math.PI },
    };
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

  // Route to the interaction side of the furniture. The same padded footprints
  // constrain manual travel and the straight sections of automatic paths.
  private path(to: Point2) {
    const points: Point2[] = [[this.x, this.z], to];
    for (const [left, right, back, front] of this.obstacles) {
      for (const x of [left, right])
        for (const z of [back, front]) {
          if (this.clearFloor(x, z)) points.push([x, z]);
        }
    }
    const cost = points.map(() => Infinity),
      previous = points.map(() => -1);
    const visited = new Set<number>();
    cost[0] = 0;
    while (!visited.has(1)) {
      let next = -1;
      for (let i = 0; i < points.length; i++) {
        if (!visited.has(i) && cost[i] < (cost[next] ?? Infinity)) next = i;
      }
      if (next < 0) return [];
      visited.add(next);
      const [x, z] = points[next];
      points.forEach(([a, b], i) => {
        const distance = cost[next] + Math.hypot(a - x, b - z);
        if (distance >= cost[i]) return;
        // Intersect the segment with the interior of each box. Travelling
        // along an edge is valid, just as it is with the joystick.
        const crosses = this.obstacles.some(([l, r, back, front]) => {
          const [x0, x1] = interval(x, a, l, r),
            [z0, z1] = interval(z, b, back, front);
          return Math.max(0, x0, z0) < Math.min(1, x1, z1);
        });
        if (!crosses) {
          cost[i] = distance;
          previous[i] = next;
        }
      });
    }
    const path: Point2[] = [];
    for (let i = 1; i > 0; i = previous[i]) path.unshift(points[i]);
    return path;
  }

  private route: Point2[] = [];
  private destination?: Arrival;
  private rising = false;
  private settle = 0;
  private pause = 0;
  private seat?: Arrival;
  seated = 0;
  benchOffset = 0;
  get crossLegged() {
    return this.seat === this.videos ? ease((this.seated - 0.26) / 0.74) : 0;
  }
  get playingPiano() {
    return this.seat === this.piano ? ease((this.settle - 2.46) / 0.76) : 0;
  }
  chairYaw = chair.yaw;

  approach(view: View) {
    this.pause = 0;
    this.destination = undefined;
    this.route = [];
    this.rising = false;
    this.move(0, 0);
    // The wide view pulls back before standing. Between stations the
    // follow camera stays with the character as he gets out of the chair.
    if (view === "room") return;
    const target = this.destinations[view];
    if (target && target === this.seat) {
      if (this.settle < target.duration!) this.destination = target;
      return;
    }
    this.rising = this.sitting;
    if (!target) return;
    this.destination = target;
    if (!this.rising) this.startPath(target);
  }

  private startPath(target: Arrival) {
    this.route = this.path(target.at);
    if (!this.route.length) this.destination = undefined;
  }

  get approaching() {
    return this.rising || !!this.destination;
  }
  get sitting() {
    return this.settle > 0;
  }

  private face(yaw: number, dt: number) {
    const delta = yaw - this.yaw;
    this.yaw +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-13 * dt));
  }

  // Stay in the piano frame through the whole manoeuvre. Running the same
  // path backwards also lets the user interrupt it at any point.
  private pianoPose(dt: number) {
    const t = this.settle;
    const out = ease(t / 0.46),
      slide = ease((t - 2.54) / 0.59);
    const depth =
      this.benchRest +
      (pulled - this.benchRest) * out -
      (pulled - playing) * slide;
    this.benchOffset = depth - this.benchRest;
    const around = ease((t - 0.37) / 0.52);
    const across = ease((t - 0.89) / 0.65);
    this.seated = ease((t - 1.83) / 0.67);
    const [x, z] = this.byBench(
      end * (1 - across),
      pulled + (aisle - pulled) * around + (depth - aisle) * this.seated,
    );
    const dx = x - this.x,
      dz = z - this.z;
    const walking = t > 0.34 && t < 1.55 && Math.hypot(dx, dz) > 0.001;
    if (dt >= this.piano.duration!) {
      this.yaw = this.piano.yaw;
      this.stride = 0;
    } else {
      this.face(walking ? Math.atan2(dx, dz) : this.piano.yaw, dt);
      this.advance(walking ? Math.hypot(dx, dz) : 0, dt);
    }
    this.x = x;
    this.z = z;
  }

  private seatPose(dt: number) {
    if (this.seat === this.piano) return this.pianoPose(dt);
    if (this.seat === this.videos) {
      this.seated = ease((this.settle - 0.3) / 1.13);
      return;
    }
    const lower = ease((this.settle - 0.35) / 0.66);
    const swivel = ease((this.settle - 1.03) / 0.62);
    this.seated = lower;
    this.chairYaw =
      chair.yaw +
      (Math.PI / 2 - chair.yaw) * ease(this.settle / 0.35) -
      (Math.PI / 2) * swivel;
    this.x = chair.x - 4.45 * (1 - lower);
    this.z = chair.z;
    if (this.settle >= 0.35) this.yaw = (-Math.PI / 2) * (1 + swivel);
  }

  stand(dt: number) {
    this.settle = Math.max(0, this.settle - dt);
    this.seatPose(dt);
    if (!this.sitting) this.seat = undefined;
    return this.sitting;
  }

  private arrive(dt: number, instant: boolean) {
    const target = this.destination!;
    if (instant) {
      [this.x, this.z] = target.at;
      this.route = [];
      this.yaw = target.yaw;
      this.stride = 0;
    }
    const waypoint = this.route[0];
    if (waypoint) {
      const [a, b] = waypoint;
      const distance = Math.hypot(a - this.x, b - this.z);
      const travel = Math.min(10 * dt, distance);
      if (distance > 0) {
        this.face(Math.atan2(a - this.x, b - this.z), dt);
        this.x += ((a - this.x) * travel) / distance;
        this.z += ((b - this.z) * travel) / distance;
      }
      this.advance(travel, dt);
      if (travel === distance) {
        [this.x, this.z] = waypoint;
        this.route.shift();
      }
      return true;
    }
    if (target !== this.piano) {
      this.advance(0, dt);
      this.face(target.yaw, dt);
    }
    if (target.duration) {
      this.seat = target;
      this.settle = instant
        ? target.duration
        : Math.min(target.duration, this.settle + dt);
      this.seatPose(instant ? target.duration : dt);
      if (this.settle < target.duration) return true;
    } else if (
      !instant &&
      (this.stride > 0 || Math.cos(this.yaw - target.yaw) < 0.999)
    )
      return true;
    // Give the visitor a beat to read the front of the projector before
    // the camera moves over their shoulder.
    if (target === this.destinations.activity && !instant) {
      this.pause += dt;
      if (this.pause < 0.48) return true;
    }
    this.destination = undefined;
    return false;
  }

  private advance(distance: number, dt: number) {
    this.phase += (distance * Math.PI) / 4.5;
    this.stride = Math.max(
      0,
      Math.min(1, this.stride + (distance > 0 ? 1 : -1) * dt * 6),
    );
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
      focus: [this.x, this.floor + 6.45 - this.crossLegged * 2.3, this.z - 2.3],
      azimuth: azimuth + 0.54 * this.crossLegged - 0.23 * this.playingPiano,
      pitch: 0.53,
      unit: Math.min(l.width / 19, l.height / 25),
      dx: 0,
      dy: 0,
    };
  }

  // Convert screen directions to the camera's ground axes. Resolve one axis
  // at a time so holding a diagonal slides along the edge of a piece of furniture.
  step(dt: number, instant = false) {
    if (this.rising) {
      if (this.stand(instant ? Infinity : dt)) return true;
      this.rising = false;
      if (this.destination) this.startPath(this.destination);
    }
    if (this.destination) return this.arrive(dt, instant);
    if (this.sitting) return false;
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
      this.face(Math.atan2(this.x - x, this.z - z), dt);
      const stop = this.nearby();
      if (stop !== this.nearby(x, z)) this.changed?.(stop);
    }
    this.advance(dist, dt);
    return dist > 0 || this.stride > 0;
  }
}
const azimuth = 0.28;

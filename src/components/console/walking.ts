import type { Layout, Point } from "./placement";
import type { Shot, View, walkSpace } from "./views";
import type { Surface } from "./studio-sound";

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
type Arrival = { stop: Stop; at: Point2; yaw: number; duration?: number };
export const chair = { x: -0.6, z: 11.4, yaw: 0.38 };
const deskStop: Arrival = {
  stop: "desk",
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

// Convex floor outlines in winding order, including shoulder clearance.
// A segment is blocked only if some part lies strictly inside every edge.
// This also lets the route planner use the corners as waypoints.
function footprint(points: Point2[]) {
  const edges = points.map(([x, z], i) => {
    const [a, b] = points[(i + 1) % points.length];
    const length = Math.hypot(a - x, b - z);
    const tx = (a - x) / length,
      tz = (b - z) / length;
    return {
      tx,
      tz,
      distance: (px: number, pz: number) =>
        (pz - z) * tx - (px - x) * tz - 1e-6,
    };
  });
  return {
    points,
    contains: (x: number, z: number) =>
      edges.every((edge) => edge.distance(x, z) > 0),
    crossing(x: number, z: number, a: number, b: number) {
      let enter = 0,
        leave = 1,
        hit;
      for (const edge of edges) {
        const start = edge.distance(x, z),
          end = edge.distance(a, b);
        if (start <= 0 && end <= 0) return;
        if (start <= 0 && start / (start - end) >= enter) {
          enter = start / (start - end);
          hit = edge;
        } else if (end <= 0) leave = Math.min(leave, start / (start - end));
        if (enter >= leave) return;
      }
      return hit;
    },
  };
}

function box(
  left: number,
  right: number,
  back: number,
  front: number,
  bevel = 0.9,
) {
  return footprint([
    [left + bevel, back],
    [right - bevel, back],
    [right, back + bevel],
    [right, front - bevel],
    [right - bevel, front],
    [left + bevel, front],
    [left, front - bevel],
    [left, back + bevel],
  ]);
}

// One controller shared by the input overlay and the demand-rendered scene.
// Only a change of nearby destination needs a React render.
export class Walker {
  x: number;
  z: number;
  private floor: number;
  private lensX: number;
  private obstacles: ReturnType<typeof footprint>[];
  private targets: Record<Stop, Point>;
  private lead = 0;
  private destinations: Partial<Record<View, Arrival>>;
  private piano: Arrival;
  private videos: Arrival;
  private byBench: (side: number, depth: number) => Point2;
  private benchRest: number;
  constructor(
    {
      start,
      tv,
      tvYaw,
      tvSeat,
      lens,
      lamp,
      grandAt,
      grandYaw,
      metre,
    }: typeof walkSpace,
    layout?: Layout,
  ) {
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
      stop: "piano",
      at: this.byBench(end, pulled),
      yaw: grandYaw + Math.PI,
      duration: 3.35,
    };
    this.videos = {
      stop: "videos",
      at: [tvSeat[0], tvSeat[2]],
      yaw: tvYaw + Math.PI,
      duration: 2.65,
    };
    this.destinations = {
      desk: deskStop,
      player: deskStop,
      mixer: deskStop,
      window: { stop: "window", at: [-11.45, 1.2], yaw: Math.PI },
      videos: this.videos,
      piano: this.piano,
      score: this.piano,
      "page-1": this.piano,
      "page-2": this.piano,
      savings: this.piano,
      activity: { stop: "activity", at: [lensX, lensZ + 6.15], yaw: Math.PI },
    };
    this.targets = {
      desk: [chair.x, 2.8, -0.84],
      videos: [tvX, tv[1] + 0.34, tvZ],
      piano: [grandAt[0], 1.5, grandAt[2]],
      window: [-11.6, 6.8, -3.6],
      activity: [lensX, lens[1] + metre, lensZ],
      lamp: [lampX, lamp[1] + 10.4, lampZ],
    };
    // Trace the grand in keyboard coordinates. Its narrow tail, the bench
    // and the lamp leave walkable gaps that a single box would fill.
    this.obstacles = [
      box(tvX - 5.1, tvX + 5.6, tvZ - 6.5, tvZ + 2.5),
      box(-28.1, -20.9, 8.2, 15.4),
      // The two floor planters beside the desk and TV.
      box(7.25, 13.55, -4.09, 2.21, 1.84),
      box(-25.5, -18.5, -2.7, 4.3, 2.05),
      box(
        -9.6,
        (layout?.shelfX ?? 6.62) + 1.91,
        -6,
        layout?.compact ? 10.65 : 9.75,
      ),
      box(chair.x - 3.95, chair.x + 3.95, chair.z - 3.95, chair.z + 3.95, 2.3),
      footprint(
        [
          [-7.4, -16],
          [-6.6, -20.2],
          [-4.4, -21.25],
          [-1.35, -21.25],
          [1.45, -19],
          [7.3, -6.7],
          [7.3, 1],
          [6.3, 2],
          [-6.4, 2],
          [-7.4, 1],
        ].map(([x, z]) => this.byBench(x, z)),
      ),
      footprint(
        [
          [-4.2, 1],
          [4.2, 1],
          [4.2, 5.2],
          [3.2, 6.2],
          [-3.2, 6.2],
          [-4.2, 5.2],
        ].map(([x, z]) => this.byBench(x, z)),
      ),
      box(lensX - 6.8, lensX + 6.8, lensZ - 3.15, lensZ + 3.15),
      box(lampX - 3.95, lampX + 3.95, lampZ - 3.95, lampZ + 3.95, 2.32),
    ];
  }
  clearFloor(x: number, z: number) {
    return (
      x >= -63 &&
      x <= 29 &&
      z >= -1.4 &&
      z <= 58 &&
      !this.obstacles.some((o) => o.contains(x, z))
    );
  }

  // The closest place to stand. A click on the piano or the desk means going
  // over to it, not through it.
  private clearest(x: number, z: number): Point2 | undefined {
    x = Math.max(-63, Math.min(29, x));
    z = Math.max(-1.4, Math.min(58, z));
    if (this.clearFloor(x, z)) return [x, z];
    let best: Point2 | undefined,
      nearest = Infinity;
    for (const { points } of this.obstacles)
      points.forEach(([ax, az], i) => {
        const [bx, bz] = points[(i + 1) % points.length];
        const length = (bx - ax) ** 2 + (bz - az) ** 2;
        const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length;
        // Try the corners too, in case another object covers the middle.
        for (const t of [Math.max(0, Math.min(1, along)), 0, 1]) {
          const px = ax + (bx - ax) * t,
            pz = az + (bz - az) * t;
          const distance = Math.hypot(px - x, pz - z);
          if (distance < nearest && this.clearFloor(px, pz)) {
            nearest = distance;
            best = [px, pz];
          }
        }
      });
    return best;
  }

  // Stroll to a point on the floor. Steering by hand takes over at any time.
  walkTo(x: number, z: number) {
    if (this.approaching || this.sitting) return false;
    this.move(0, 0);
    const to = this.clearest(x, z);
    if (to) this.stroll = this.path(to);
    return this.stroll.length > 0;
  }
  private stroll: Point2[] = [];
  get heading(): Point2 | undefined {
    return this.stroll.at(-1);
  }

  nearby(x = this.x, z = this.z): Stop | null {
    if (x <= -9.6 && x >= -19 && z < 5) return "window";
    if (x < -12 && x > -26 && z >= 3 && z < 20) return "videos";
    if (x > 24 && z > 1 && z < 18) return "lamp";
    if (Math.abs(x - this.lensX) < 10 && z >= 21 && z < 33) return "activity";
    if (x > 4 && x < 24 && z >= 1 && z < 23) return "piano";
    if (x >= -12 && x <= 4 && z < 19) return "desk";
    return null;
  }

  // Route to the interaction side of the furniture. The same padded footprints
  // constrain manual travel and the straight sections of automatic paths.
  private path(to: Point2) {
    const points: Point2[] = [[this.x, this.z], to];
    for (const obstacle of this.obstacles)
      for (const point of obstacle.points)
        if (this.clearFloor(...point)) points.push(point);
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
        const crosses = this.obstacles.some((o) => o.crossing(x, z, a, b));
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
    return this.seat === this.videos ? this.seated : 0;
  }
  // The floor cushion is soft enough to walk over. Ease up its rounded
  // edge and compress it under the feet, then further under the hips.
  private get onCushion() {
    const [x, z] = this.videos.at;
    return ease(
      (3.2 - Math.max(Math.abs(this.x - x), Math.abs(this.z - z))) / 1.85,
    );
  }
  get cushionPressure() {
    return (
      this.onCushion * (0.52 + 0.48 * ease((this.crossLegged - 0.31) / 0.53))
    );
  }
  get cushionHeight() {
    return 0.98 - 0.51 * this.cushionPressure;
  }
  get cushionLift() {
    return this.onCushion * this.cushionHeight;
  }
  get playingPiano() {
    return this.seat === this.piano ? ease((this.settle - 2.46) / 0.76) : 0;
  }
  chairYaw = chair.yaw;

  approach(view: View) {
    this.pause = 0;
    this.lead = 0;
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
    this.lead = 0.24;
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
      this.seated = Math.min(1, Math.max(0, (this.settle - 0.33) / 2.25));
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

  private travel(route: Point2[], dt: number) {
    if (!route.length) return false;
    const [a, b] = route[0];
    const distance = Math.hypot(a - this.x, b - this.z);
    const travel = Math.min(10 * dt, distance);
    if (distance > 0) {
      this.face(Math.atan2(a - this.x, b - this.z), dt);
      this.x += ((a - this.x) * travel) / distance;
      this.z += ((b - this.z) * travel) / distance;
    }
    this.advance(travel, dt);
    if (travel === distance) {
      [this.x, this.z] = [a, b];
      route.shift();
    }
    return true;
  }

  private arrive(dt: number, instant: boolean) {
    const target = this.destination!;
    if (instant) {
      [this.x, this.z] = target.at;
      this.route = [];
      this.yaw = target.yaw;
      this.stride = 0;
    }
    if (this.travel(this.route, dt)) return true;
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

  // The rug in surfaces.tsx, in the same frame as the bench.
  private get surface(): Surface {
    if (this.onCushion > 0.25) return "cushion";
    const [x, z] = this.byBench(0, 0);
    const dx = this.x - x,
      dz = this.z - z;
    const yaw = this.piano.yaw - Math.PI;
    const side = dx * Math.cos(yaw) - dz * Math.sin(yaw),
      depth = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    return Math.abs(side) < 6.95 && depth > -17.8 && depth < 5.9
      ? "rug"
      : "wood";
  }

  private advance(distance: number, dt: number) {
    const steps = Math.floor(this.phase / Math.PI);
    this.phase += (distance * Math.PI) / 4.5;
    // Each leg strikes its heel as the phase passes a multiple of pi.
    if (Math.floor(this.phase / Math.PI) > steps)
      this.footfall?.(this.surface);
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
  private footfall?: (surface: Surface) => void;
  onFootfall(footfall: (surface: Surface) => void) {
    this.footfall = footfall;
    return () => {
      this.footfall = undefined;
    };
  }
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
  // A key tapped during the loader has already been released. Count its
  // short step in simulation time so a slow first frame can't swallow it.
  private tapTime = 0;
  move(x: number, y: number, tap = false) {
    this.tapTime = tap ? 0.16 : 0;
    this.stroll = [];
    this.horizontal = x;
    this.vertical = y;
    this.wake?.();
  }

  follow(l: Layout): Shot {
    return {
      focus: [
        this.x,
        this.floor + this.cushionLift + 6.45 - this.crossLegged * 2.3,
        this.z - 2.3,
      ],
      azimuth: azimuth + 0.54 * this.crossLegged - 0.23 * this.playingPiano,
      pitch: 0.53,
      unit: Math.min(l.width / 19, l.height / 25),
      dx: 0,
      dy: 0,
    };
  }

  // Look at the object, not the waypoint on the floor. During manual travel
  // only glance at nearby objects in the forward field of view.
  glance() {
    const stop = this.nearby();
    const automatic = this.destination;
    const point = automatic
      ? this.targets[automatic.stop]
      : stop && this.stride && this.targets[stop];
    if (!point) return;
    const dx = point[0] - this.x,
      dz = point[2] - this.z;
    const angle = Math.atan2(dx, dz) - this.yaw;
    const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
    const distance = Math.hypot(dx, dz);
    if (!automatic && (Math.abs(yaw) > 1.15 || distance > 14)) return;
    const interest = automatic
      ? this.lead > 0
        ? 1
        : 1 - ease((Math.abs(yaw) - 1.35) / 1.65)
      : 0.48;
    const pitch = Math.atan2(
      this.floor +
        11.55 -
        2.12 * this.seated -
        3.2 * this.crossLegged -
        point[1],
      distance,
    );
    return {
      yaw: Math.max(-0.82, Math.min(0.82, yaw)) * interest,
      pitch: Math.max(-0.16, Math.min(0.29, pitch)) * interest,
    };
  }

  step(dt: number, instant = false) {
    if (this.destination && this.lead > 0) {
      this.lead = instant ? 0 : Math.max(0, this.lead - dt);
      if (this.lead > 0) return true;
    }
    if (this.rising) {
      if (this.stand(instant ? Infinity : dt)) return true;
      this.rising = false;
      if (this.destination) this.startPath(this.destination);
    }
    if (this.destination) return this.arrive(dt, instant);
    if (this.sitting) return false;
    if (this.stroll.length) {
      const stop = this.nearby();
      const end = this.heading!;
      if (instant) {
        [this.x, this.z] = end;
        this.stroll = [];
        this.stride = 0;
      } else this.travel(this.stroll, dt);
      if (this.nearby() !== stop) this.changed?.(this.nearby());
      return true;
    }
    const tapping = this.tapTime > 0;
    if (tapping) {
      dt = Math.min(dt, this.tapTime, 0.075);
      this.tapTime -= dt;
    }
    // Convert screen directions to the camera's ground axes.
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
    const slide = (a: number, b: number) => {
      if (
        !this.clearFloor(a, b) ||
        this.obstacles.some((o) => o.crossing(x, z, a, b))
      )
        return false;
      this.x = a;
      this.z = b;
      return true;
    };
    if ((dx || dz) && !slide(x + dx, z + dz)) {
      // Keep the component parallel to a sloping rim or rounded corner.
      const hit = this.obstacles
        .map((o) => o.crossing(x, z, x + dx, z + dz))
        .find(Boolean);
      if (hit) {
        const along = dx * hit.tx + dz * hit.tz;
        slide(x + along * hit.tx, z + along * hit.tz);
      } else if (!slide(x + dx, z)) slide(x, z + dz);
    }
    const dist = Math.hypot(this.x - x, this.z - z);
    if (dist > 0) {
      this.face(Math.atan2(this.x - x, this.z - z), dt);
      const stop = this.nearby();
      if (stop !== this.nearby(x, z)) this.changed?.(stop);
    }
    if (tapping && !this.tapTime) this.horizontal = this.vertical = 0;
    this.advance(dist, dt);
    return this.tapTime > 0 || dist > 0 || this.stride > 0;
  }
}
const azimuth = 0.28;

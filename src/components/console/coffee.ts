import type { Cue } from "./studio-sound";

function smooth(t: number, from: number, to: number) {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

const length = 3.7;

// Each part runs from 0 to 1 and back: the mug's flight to his hand, the arm
// that meets it, the lift to his mouth, and the tip of the mug.
export function sipPose(t: number) {
  return {
    carry: smooth(t, 0.05, 0.85) * (1 - smooth(t, 2.85, 3.62)),
    arm: smooth(t, 0.05, 0.75) * (1 - smooth(t, 2.95, length)),
    raise: smooth(t, 0.9, 1.4) * (1 - smooth(t, 2.35, 2.85)),
    tip: smooth(t, 1.35, 1.7) * (1 - smooth(t, 2.1, 2.42)),
  };
}

const cues: [time: number, cue: Cue][] = [
  [0.06, "mug-up"],
  [1.55, "sip"],
  [3.6, "mug-down"],
];

// Max and the mug are drawn in different parts of the scene. They share this
// clock, and he reports where his hand is for the mug to follow.
export class Sip {
  private time = 0;
  hand = { x: 0, y: 0, z: 0, yaw: 0 };
  pose = sipPose(0);
  private wake?: () => void;
  onStart(wake: () => void) {
    this.wake = wake;
    return () => {
      this.wake = undefined;
    };
  }
  get active() {
    return this.time > 0;
  }
  hold({ x, y, z }: { x: number; y: number; z: number }, yaw: number) {
    this.hand = { x, y, z, yaw };
  }
  start() {
    if (this.active) return;
    this.time = 0.001;
    this.wake?.();
  }
  // Without motion, skip the flight and hold the mug at his mouth for a beat.
  step(dt: number, still: boolean, play: (cue: Cue) => void) {
    if (!this.active) return;
    const before = this.time;
    if (still && before < 1.5) this.time = 1.5;
    this.time += Math.min(dt, 0.1) * (still ? 0.5 : 1);
    if (still && this.time > 2.1) this.time = length;
    for (const [time, cue] of cues)
      if (before < time && this.time >= time && (!still || cue === "sip"))
        play(cue);
    if (this.time >= length) this.time = 0;
    this.pose = sipPose(this.time);
  }
}

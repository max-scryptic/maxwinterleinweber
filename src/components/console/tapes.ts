import type { Layout, Point } from "./placement";
import { tripodAt, type Shot } from "./views";

export type Tape = { index: number; phase: "loading" | "playing" | "ejecting" };
export type TapeDrive = {
  tape: Tape | null;
  settled: (loaded: boolean) => void;
};

export const cassettes: { at: Point; yaw: number; color: string }[] = [
  { at: [-20.32, 0.12, 10.12], yaw: 0.33, color: "#ff9157" },
  { at: [-18.01, 0.12, 10.52], yaw: 0.08, color: "#b099ff" },
  { at: [-15.72, 0.12, 10.16], yaw: -0.19, color: "#51d9c8" },
];

export const headAt: Point = [tripodAt[0], tripodAt[1] + 8.52, tripodAt[2]];
export const hinge: Point = [-1.69, 0, 1.22];
export const lcdWidth = 3.04;
export const lcdHeight = (lcdWidth * 9) / 16;
export const lcdY = 0.13;

export function playbackShot({ width, height }: Layout): Shot {
  const margin = height < 540 ? 116 : width <= 850 ? 226 : 178;
  return {
    focus: [headAt[0] + hinge[0] - 1.68, headAt[1], headAt[2] + hinge[2]],
    unit: Math.min(width / 3.5, Math.max(150, height - margin) / 2.45),
    azimuth: 0,
    pitch: 0,
    dx: 0,
    dy: width <= 850 && height >= 540 ? -24 : 0,
  };
}

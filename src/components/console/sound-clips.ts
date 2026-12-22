import type { Cue } from "./studio-sound";

export type Layer = {
  // A recording in public/sounds, or several takes of it to pick from.
  clip: string | string[];
  // Seconds after the cue, for sounds that follow an animation.
  at?: number;
  gain?: number;
  rate?: number;
  // How far each play may drift in pitch and level, so repeats don't sound
  // like a machine.
  vary?: number;
};

const takes = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${name}-${i + 1}`);

export const cues: Record<Cue, Layer[]> = {
  tap: [{ clip: "tap", vary: 0.04 }],
  switch: [{ clip: "switch", vary: 0.03 }],
  paper: [{ clip: takes("paper", 3), vary: 0.05 }],
  hologram: [{ clip: "hologram" }],
  "lamp-on": [{ clip: "lamp-on" }],
  "lamp-off": [{ clip: "lamp-off" }],
  "tv-on": [{ clip: "tv-on" }, { clip: "tv-warm", at: 0.12 }],
  "tv-off": [{ clip: "tv-off" }],
  "tv-tune": [{ clip: "switch" }, { clip: "tv-static", at: 0.03 }],
  // The cartridge seats 1.11 s after it leaves the desk.
  "cartridge-in": [
    { clip: "cartridge-lift" },
    { clip: "cartridge-in", at: 1.1 },
  ],
  // It comes free of the machine after 0.72 s.
  "cartridge-out": [{ clip: "switch" }, { clip: "cartridge-out", at: 0.7 }],
  "disc-in": [{ clip: "disc-in" }],
  "disc-seat": [{ clip: "disc-seat" }, { clip: "disc-spin", at: 0.1 }],
  "disc-out": [{ clip: "disc-out" }],
  "disc-down": [{ clip: "disc-down" }],
  "mug-up": [{ clip: "mug-up", vary: 0.03 }],
  "mug-down": [{ clip: "mug-down", vary: 0.03 }],
  sip: [{ clip: "sip", vary: 0.05 }],
  thunder: [{ clip: takes("thunder", 2), vary: 0.08 }],
  "step-wood": [{ clip: takes("step-wood", 6), vary: 0.06 }],
  "step-rug": [{ clip: takes("step-rug", 6), vary: 0.06 }],
  // The cushion is the rug again, slower and softer.
  "step-cushion": [
    { clip: takes("step-rug", 6), rate: 0.78, gain: 0.8, vary: 0.06 },
  ],
};

// The file runs past the loop on purpose. See scripts/studio-sounds.mjs.
export const rain = { clip: "rain", from: 0.2, length: 24 };

export const clips = [
  ...new Set([
    rain.clip,
    ...Object.values(cues).flatMap((layers) =>
      layers.flatMap(({ clip }) => clip),
    ),
  ]),
];

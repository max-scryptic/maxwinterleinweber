// A short original piece for Max to play while he sits at the grand. Eight
// bars in D, then the same bars with the first half of the tune an octave
// lower. Notes are MIDI numbers and times are in beats.
export type RecitalNote = {
  beat: number;
  midi: number;
  velocity: number;
  hand: "left" | "right";
};

export const tempo = 74;

// Broken chords in quavers, up and back down again.
const left = [
  [43, 50, 57, 59, 62, 59, 57, 50],
  [45, 52, 57, 61, 64, 61, 57, 52],
  [42, 49, 57, 61, 64, 61, 57, 49],
  [47, 54, 61, 62, 66, 62, 61, 54],
  [43, 50, 57, 59, 62, 59, 57, 50],
  [40, 47, 54, 55, 59, 55, 54, 47],
  [45, 52, 57, 62, 64, 61, 57, 52],
  [38, 45, 52, 54, 57, 54, 52, 45],
];
const right: [beat: number, midi: number][][] = [
  [
    [0, 78],
    [1.5, 76],
    [2, 74],
  ],
  [
    [0, 73],
    [1, 76],
    [2, 81],
  ],
  [
    [0.5, 81],
    [1, 78],
    [2, 76],
    [3, 73],
  ],
  [[0, 74]],
  [
    [0, 83],
    [1.5, 81],
    [2, 78],
    [3, 74],
  ],
  [
    [0, 76],
    [1.5, 78],
    [2, 79],
  ],
  [
    [0, 78],
    [1, 76],
    [2, 74],
    [3, 73],
  ],
  [[0, 74]],
];

export const recital: RecitalNote[] = [0, 1]
  .flatMap((verse) =>
    left.flatMap((chord, bar) => {
      const start = (verse * left.length + bar) * 4;
      const drop = verse && bar < 4 ? 12 : 0;
      return [
        ...chord.map((midi, i) => ({
          beat: start + i / 2,
          midi,
          velocity: i ? 0.3 + 0.05 * Math.sin(i) : 0.46,
          hand: "left" as const,
        })),
        ...right[bar].map(([beat, midi]) => ({
          beat: start + beat,
          midi: midi - drop,
          velocity: beat % 2 ? 0.52 : 0.62,
          hand: "right" as const,
        })),
      ];
    }),
  )
  .sort((a, b) => a.beat - b.beat);

// Let the last chord ring before starting again.
export const recitalLength = 2 * left.length * 4 + 6;

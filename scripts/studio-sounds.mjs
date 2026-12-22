// Cut the studio's sound effects out of the Freesound recordings listed in
// public/sounds/README.md. Needs ffmpeg.
//
//   node scripts/studio-sounds.mjs path/to/recordings
//
// The recordings are named by their Freesound number, such as 272022.mp3.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const rate = 44100;
const out = fileURLToPath(new URL("../public/sounds/", import.meta.url));

// Start and end are seconds into the recording. Level is the loudest 50 ms in
// dBFS, so takes of the same sound match and nothing jumps out of the room.
const cuts = {
  tap: { from: 858919, start: 0.012, end: 0.12, level: -36, low: 200 },
  switch: { from: 423512, start: 1.97, end: 2.08, level: -31, low: 120 },
  "paper-1": { from: 885858, start: 0.12, end: 1.09, level: -33, low: 150 },
  "paper-2": { from: 431871, start: 0.06, end: 0.72, level: -33, low: 150 },
  "paper-3": { from: 59879, start: 0.5, end: 1.35, level: -33, low: 150 },
  hologram: { from: 627794, start: 0.062, end: 0.49, level: -37, out: 0.3 },
  "lamp-on": { from: 235540, start: 4.133, end: 4.38, level: -30, low: 100 },
  "lamp-off": { from: 235540, start: 5.538, end: 5.79, level: -31, low: 100 },
  "tv-on": { from: 693859, start: 0.025, end: 0.37, level: -29, low: 80 },
  "tv-off": { from: 693859, start: 1.09, end: 1.38, level: -29, low: 80 },
  "tv-warm": {
    from: 633174,
    start: 3.8,
    end: 5.1,
    level: -36,
    low: 80,
    in: 0.12,
    out: 0.7,
  },
  "tv-static": {
    from: 633174,
    start: 5.0,
    end: 5.3,
    level: -36,
    low: 120,
    in: 0.012,
    out: 0.08,
  },
  "cartridge-lift": {
    from: 159342,
    start: 9.02,
    end: 9.26,
    level: -36,
    low: 120,
  },
  "cartridge-in": {
    from: 159342,
    start: 11.32,
    end: 11.75,
    level: -25,
    low: 70,
  },
  "cartridge-out": {
    from: 159342,
    start: 14.29,
    end: 14.75,
    level: -29,
    low: 70,
  },
  "disc-in": {
    from: 203108,
    start: 2.8,
    end: 3.4,
    level: -34,
    low: 90,
    out: 0.25,
  },
  "disc-seat": {
    from: 505382,
    start: 3.04,
    end: 3.38,
    level: -29,
    low: 90,
    out: 0.16,
  },
  "disc-spin": {
    from: 211406,
    start: 17.8,
    end: 20.4,
    level: -44,
    low: 90,
    in: 0.2,
    out: 1.2,
  },
  "disc-out": {
    from: 203108,
    start: 0.8,
    end: 1.5,
    level: -32,
    low: 90,
    out: 0.35,
  },
  "disc-down": { from: 505382, start: 1.53, end: 1.88, level: -33, low: 120 },
  "mug-up": { from: 344704, start: 2.93, end: 3.3, level: -35, low: 70 },
  "mug-down": { from: 272022, start: 0.05, end: 0.6, level: -29, low: 60 },
  sip: {
    from: 422263,
    start: 4.6,
    end: 5.35,
    level: -31,
    low: 180,
    in: 0.18,
    out: 0.2,
    clean: true,
  },
  "thunder-1": {
    from: 581123,
    start: 2.4,
    end: 14.5,
    level: -23,
    in: 0.4,
    out: 6,
  },
  "thunder-2": {
    from: 195522,
    start: 5.3,
    end: 15,
    level: -23,
    low: 25,
    in: 0.3,
    out: 5,
  },
  ...takes(
    "step-wood",
    582202,
    0.34,
    { level: -33, low: 60 },
    [1.57, 2.67, 3.72, 4.82, 5.93, 7.01],
  ),
  ...takes(
    "step-rug",
    732573,
    0.32,
    { level: -34, low: 70 },
    [16.95, 19.4, 21.39, 23.31, 25.16, 27.08],
  ),
  rain: { from: 845591, start: 18, loop: 24, blend: 2, level: -33, low: 80 },
};

function takes(name, from, length, options, starts) {
  return Object.fromEntries(
    starts.map((start, i) => [
      `${name}-${i + 1}`,
      { from, start, end: start + length, ...options },
    ]),
  );
}

function ffmpeg(args, input) {
  return execFileSync("ffmpeg", ["-v", "error", ...args], {
    input,
    maxBuffer: 1 << 28,
  });
}

function read(file, { start, end, low, clean }, channels) {
  // Filter the whole recording first, so its edges settle outside the cut.
  const filters = [
    clean && "afftdn=nr=18:nt=w",
    low && `highpass=f=${low}`,
    `atrim=${start}:${end}`,
  ].filter(Boolean);
  const raw = ffmpeg([
    ...["-i", file, "-ac", channels, "-ar", rate, "-af", filters.join(",")],
    ...["-f", "f32le", "-"],
  ]);
  return new Float32Array(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  );
}

// Fold the end of the recording into its start, then repeat a little of the
// loop at the end. The player loops inside that margin, because MP3 decoders
// disagree about how much silence surrounds the sound.
function loop(data, channels, { loop, blend }) {
  const frames = loop * rate,
    fold = blend * rate,
    margin = rate / 2;
  const result = new Float32Array((frames + margin) * channels);
  for (let i = 0; i < frames + margin; i++) {
    const at = i % frames;
    const mix = (Math.min(1, at / fold) * Math.PI) / 2;
    for (let c = 0; c < channels; c++)
      result[i * channels + c] =
        data[at * channels + c] * Math.sin(mix) +
        (at < fold ? data[(at + frames) * channels + c] * Math.cos(mix) : 0);
  }
  return result;
}

function loudest(data, channels) {
  const block = Math.round(rate * 0.05) * channels;
  let peak = 0;
  for (let i = 0; i < data.length; i += block / 5) {
    let sum = 0;
    for (let j = i; j < Math.min(i + block, data.length); j++)
      sum += data[j] ** 2;
    peak = Math.max(peak, Math.sqrt(sum / block));
  }
  return peak;
}

const folder = process.argv[2];
if (!folder) throw new Error("Give the folder that holds the recordings.");
mkdirSync(out, { recursive: true });
for (const [name, cut] of Object.entries(cuts)) {
  const channels = cut.loop ? 2 : 1;
  const end = cut.end ?? cut.start + cut.loop + cut.blend + 0.1;
  let data = read(join(folder, `${cut.from}.mp3`), { ...cut, end }, channels);
  if (cut.loop) data = loop(data, channels, cut);
  else {
    const rise = (cut.in ?? 0.002) * rate,
      fall = (cut.out ?? 0.06) * rate;
    for (let i = 0; i < data.length; i++)
      data[i] *=
        Math.min(1, i / rise) * Math.min(1, (data.length - 1 - i) / fall) ** 2;
  }
  let gain = 10 ** (cut.level / 20) / loudest(data, channels);
  const peak = data.reduce((most, x) => Math.max(most, Math.abs(x)), 0) * gain;
  if (peak > 0.9) gain *= 0.9 / peak;
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  ffmpeg(
    [
      ...["-y", "-f", "f32le", "-ar", rate, "-ac", channels, "-i", "-"],
      ...["-map_metadata", -1, "-codec:a", "libmp3lame"],
      ...(cut.loop ? ["-b:a", "96k"] : ["-q:a", 3]),
      join(out, `${name}.mp3`),
    ],
    Buffer.from(data.buffer),
  );
  console.log(name, (data.length / channels / rate).toFixed(2) + " s");
}

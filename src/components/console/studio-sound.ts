import { recital, recitalLength, tempo } from "./recital.ts";
import { clips, cues, rain as shower } from "./sound-clips.ts";

export type Surface = "wood" | "rug" | "cushion";
export type Cue =
  | "tap"
  | "switch"
  | "paper"
  | "hologram"
  | "lamp-on"
  | "lamp-off"
  | "tv-on"
  | "tv-off"
  | "tv-tune"
  | "cartridge-in"
  | "cartridge-out"
  | "disc-in"
  | "disc-seat"
  | "disc-out"
  | "disc-down"
  | "mug-up"
  | "mug-down"
  | "sip"
  | "thunder"
  | "step-wood"
  | "step-rug"
  | "step-cushion";

type Graph = {
  ctx: BaseAudioContext;
  effects: GainNode;
  piano: GainNode;
  rain: GainNode;
};

// Struck strings: stretched partials that die away faster the higher they
// sit, two slightly detuned strings per note, and the knock of the hammer.
export function grandTone(midi: number, rate = 24000) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const seconds = Math.max(1.3, 4.4 - (midi - 21) * 0.034);
  const data = new Float32Array(Math.round(rate * seconds));
  const stretch = 0.00012 * 2 ** ((midi - 45) / 14);
  const decay = 0.72 * 2 ** ((midi - 60) / 17);
  for (let n = 1; n <= 14; n++) {
    const partial = n * hz * Math.sqrt(1 + stretch * n * n);
    if (partial > rate * 0.42) break;
    // Bass strings have a weak fundamental and more of the upper partials.
    const level =
      (n === 1 && midi < 45 ? 0.6 : 1) / n ** (midi < 45 ? 1.15 : 1.5);
    // One string drops quickly after the strike and the other rings on.
    for (const [detune, weight, speed] of [
      [1, 0.62, 3.4],
      [1.0006, 0.38, 0.8],
    ]) {
      // Rotate a phasor instead of calling Math.sin for every sample.
      const angle = (2 * Math.PI * partial * detune) / rate;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const fade = Math.exp((-decay * speed * (1 + 0.32 * (n - 1))) / rate);
      let re = 0,
        im = level * weight;
      for (let i = 0; i < data.length; i++) {
        data[i] += re;
        const next = (re * c + im * s) * fade;
        im = (im * c - re * s) * fade;
        re = next;
      }
    }
  }
  let seed = midi * 7919,
    knock = 0;
  for (let i = 0; i < rate * 0.03; i++) {
    seed = (seed * 16807) % 2147483647;
    knock += ((seed / 2147483647) * 2 - 1 - knock) * 0.16;
    data[i] += knock * 0.55 * Math.exp((-i / rate) * 150);
  }
  const attack = rate * 0.0025,
    release = rate * 0.25;
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] *= Math.min(1, i / attack, (data.length - i) / release);
    peak = Math.max(peak, Math.abs(data[i]));
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  return data;
}

// Everything in the studio except the CD player, the TV and the desk
// keyboard. The effects and the grand have separate levels, so switching
// the effects off leaves the piano playable.
export class StudioSound {
  private graph?: Graph;
  private tones = new Map<number, AudioBuffer>();
  private audible;
  private shower = 0;
  private loading?: Promise<unknown>;
  private clips = new Map<string, AudioBuffer>();
  private lastTake = new Map<Cue, string>();
  constructor(sound = true, effects = true) {
    this.audible = { sound, effects, hidden: false };
  }
  // Keys held down for the scene to light, by the time they come back up.
  readonly keys = new Map<number, number>();
  private struck = { left: -Infinity, right: -Infinity };
  private wake?: () => void;

  // Fetch and decode the recordings before the first press, so that press has
  // a sound. An offline context can decode while the browser still blocks
  // playback. A recording that fails to load stays silent.
  preload() {
    return (this.loading ??= Promise.all(
      clips.map(async (name) => {
        try {
          const response = await fetch(`/sounds/${name}.mp3`);
          if (!response.ok) return;
          const decoder = new OfflineAudioContext(1, 1, 44100);
          this.clips.set(
            name,
            await decoder.decodeAudioData(await response.arrayBuffer()),
          );
          if (name === shower.clip) this.startRain();
        } catch {}
      }),
    ));
  }

  use(ctx: BaseAudioContext) {
    if (this.graph?.ctx === ctx) return;
    this.tones.clear();
    this.shower = 0;
    const effects = ctx.createGain(),
      piano = ctx.createGain(),
      limiter = ctx.createDynamicsCompressor();
    effects.connect(ctx.destination);
    // Ringing notes pile up under a slide or a chord. Hold them below clipping.
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    piano.connect(limiter).connect(ctx.destination);
    const rain = ctx.createGain();
    rain.gain.value = 0;
    rain.connect(effects);
    this.graph = { ctx, effects, piano, rain };
    void this.preload();
    this.startRain();
    effects.gain.value = this.level("effects");
    piano.gain.value = this.level("piano");
  }

  private level(bus: "effects" | "piano") {
    const { sound, effects, hidden } = this.audible;
    return sound && !hidden && (bus === "piano" || effects) ? 1 : 0;
  }

  setAudible(change: Partial<typeof this.audible>) {
    Object.assign(this.audible, change);
    if (!this.graph) return;
    const { ctx } = this.graph;
    for (const bus of ["effects", "piano"] as const)
      this.graph[bus].gain.setTargetAtTime(
        this.level(bus),
        ctx.currentTime,
        0.025,
      );
  }

  onKeys(wake: () => void) {
    this.wake = wake;
    return () => {
      this.wake = undefined;
    };
  }

  // How far each hand is into its last note, from 1 on the strike to 0.
  hand(side: "left" | "right") {
    return Math.exp(-(performance.now() - this.struck[side]) / 150);
  }

  play(cue: Cue) {
    // Never queue sounds while muted. They would arrive late on unmute.
    if (!this.graph || !this.level("effects")) return;
    const { ctx, effects } = this.graph;
    for (const { clip, at = 0, gain = 1, rate = 1, vary = 0 } of cues[cue]) {
      const buffer = this.clips.get(this.take(cue, clip));
      if (!buffer) continue;
      const source = ctx.createBufferSource(),
        level = ctx.createGain();
      const drift = () => 1 + (Math.random() * 2 - 1) * vary;
      source.buffer = buffer;
      source.playbackRate.value = rate * drift();
      level.gain.value = gain * drift() ** 2;
      source.connect(level).connect(effects);
      source.start(ctx.currentTime + at);
    }
  }

  // Pick any take except the one heard last.
  private take(cue: Cue, clip: string | string[]) {
    if (typeof clip === "string") return clip;
    const fresh = clip.filter((name) => name !== this.lastTake.get(cue));
    const name = fresh[Math.floor(Math.random() * fresh.length)] ?? clip[0];
    this.lastTake.set(cue, name);
    return name;
  }

  // Steps and rain start without a press. Wait until the browser has let the
  // page make sound, instead of piling them up for the first click.
  private get running() {
    return this.graph?.ctx.state === "running";
  }

  ambient(cue: Cue) {
    if (this.running) this.play(cue);
  }

  step(surface: Surface) {
    this.ambient(`step-${surface}`);
  }

  private startRain() {
    const clip = this.clips.get(shower.clip);
    if (!this.graph || !clip) return;
    const { ctx, rain } = this.graph;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    source.loop = true;
    source.loopStart = shower.from;
    source.loopEnd = shower.from + shower.length;
    source.connect(rain);
    source.start(0, shower.from);
  }

  // Follow the strength of the shower on the window, from 0 to 1.
  rain(strength: number) {
    if (!this.running || strength === this.shower) return;
    // Skip changes too small to hear, but always reach silence.
    if (strength && Math.abs(strength - this.shower) < 0.004) return;
    this.shower = strength;
    const { ctx, rain } = this.graph!;
    rain.gain.setTargetAtTime(strength, ctx.currentTime, 0.22);
  }

  private strike(
    midi: number,
    velocity: number,
    when: number,
    output: AudioNode,
  ) {
    const { ctx } = this.graph!;
    let buffer = this.tones.get(midi);
    if (!buffer) {
      const data = grandTone(midi);
      buffer = ctx.createBuffer(1, data.length, 24000);
      buffer.copyToChannel(data, 0);
      this.tones.set(midi, buffer);
    }
    const source = ctx.createBufferSource(),
      felt = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = buffer;
    // A harder strike is brighter as well as louder.
    felt.type = "lowpass";
    felt.frequency.value = 900 + 7600 * velocity;
    gain.gain.value = 0.28 * velocity;
    source.connect(felt).connect(gain).connect(output);
    source.start(when);
  }

  private press(midi: number, length: number) {
    const until = performance.now() + length;
    this.keys.set(midi, until);
    this.wake?.();
    window.setTimeout(() => {
      if (this.keys.get(midi) !== until) return;
      this.keys.delete(midi);
      this.wake?.();
    }, length);
  }

  // Light the key even when muted, so the piano still responds.
  playKey(midi: number, delay = 0) {
    window.setTimeout(() => this.press(midi, 240), delay * 1000);
    if (this.graph && this.level("piano"))
      this.strike(
        midi,
        0.72,
        this.graph.ctx.currentTime + delay,
        this.graph.piano,
      );
  }

  // Schedule notes ahead of the audio clock and light the keys as each one
  // sounds. Returns a function that lifts the hands off the keys.
  perform() {
    if (!this.graph) return () => {};
    const { ctx, piano } = this.graph;
    const output = ctx.createGain();
    output.connect(piano);
    const beat = 60 / tempo;
    const timers = new Set<number>();
    let start = ctx.currentTime + 0.35,
      next = 0;
    const schedule = () => {
      // Background tabs run timers late. Pick up from the next note instead
      // of striking everything that was missed at once.
      const late = ctx.currentTime - (start + recital[next].beat * beat);
      if (late > 0.2) start += late + 0.1;
      while (start + recital[next].beat * beat < ctx.currentTime + 1.6) {
        const { beat: at, midi, velocity, hand } = recital[next];
        const when = Math.max(ctx.currentTime, start + at * beat);
        this.strike(midi, velocity, when, output);
        const timer = window.setTimeout(
          () => {
            timers.delete(timer);
            this.struck[hand] = performance.now();
            this.press(midi, hand === "left" ? 230 : 380);
          },
          (when - ctx.currentTime) * 1000,
        );
        timers.add(timer);
        if (++next === recital.length) {
          next = 0;
          start += recitalLength * beat;
        }
      }
    };
    schedule();
    const clock = window.setInterval(schedule, 400);
    return () => {
      window.clearInterval(clock);
      for (const timer of timers) window.clearTimeout(timer);
      output.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      window.setTimeout(() => output.disconnect(), 1200);
    };
  }
}

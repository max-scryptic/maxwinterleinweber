import { recital, recitalLength, tempo } from "./recital.ts";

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
  noise: AudioBuffer;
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
  constructor(sound = true, effects = true) {
    this.audible = { sound, effects, hidden: false };
  }
  private foot = 0;
  // Keys held down for the scene to light, by the time they come back up.
  readonly keys = new Map<number, number>();
  private struck = { left: -Infinity, right: -Infinity };
  private wake?: () => void;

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
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const rain = ctx.createGain();
    rain.gain.value = 0;
    rain.connect(effects);
    this.graph = { ctx, effects, piano, rain, noise };
    this.startRain(this.graph);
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

  private hiss(
    at: number,
    length: number,
    level: number,
    from: number,
    to = from,
    q = 1,
    type: BiquadFilterType = "bandpass",
    attack = 0.002,
  ) {
    const { ctx, noise, effects } = this.graph!;
    const start = ctx.currentTime + at;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(effects);
    source.start(start, Math.random() * 1.2, length + 0.02);
  }

  private tone(
    at: number,
    length: number,
    level: number,
    from: number,
    to = from,
    type: OscillatorType = "sine",
    attack = 0.002,
  ) {
    const { ctx, effects } = this.graph!;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(effects);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  play(cue: Cue) {
    // Never queue sounds while muted. They would arrive late on unmute.
    if (!this.graph || !this.level("effects")) return;
    switch (cue) {
      case "tap":
        this.hiss(0, 0.022, 0.13, 2600, 1700, 1.4);
        this.tone(0, 0.035, 0.05, 640, 380);
        break;
      case "switch":
        // Down on the spring, then back up.
        this.hiss(0, 0.02, 0.26, 1900, 1300, 1.8);
        this.tone(0, 0.05, 0.13, 190, 120, "triangle");
        this.hiss(0.075, 0.016, 0.13, 3300, 2500, 2);
        break;
      case "paper":
        this.hiss(0, 0.13, 0.1, 2400, 5200, 0.8, "bandpass", 0.05);
        this.hiss(0.09, 0.19, 0.075, 5600, 2600, 0.9, "bandpass", 0.04);
        break;
      case "hologram":
        this.tone(0, 0.13, 0.05, 520, 1040);
        this.tone(0.05, 0.22, 0.035, 1560, 1580, "triangle", 0.03);
        break;
      case "lamp-on":
      case "lamp-off": {
        const on = cue === "lamp-on";
        this.hiss(0, 0.014, 0.32, on ? 3600 : 2500, on ? 3000 : 1900, 2.2);
        this.tone(0, 0.045, 0.1, on ? 420 : 300, on ? 300 : 190, "triangle");
        this.hiss(0.03, 0.012, 0.13, on ? 4800 : 3200, undefined, 3);
        break;
      }
      case "tv-on":
        this.hiss(0, 0.03, 0.24, 1200, 700, 1.2);
        this.tone(0, 0.2, 0.17, 92, 46);
        this.hiss(0.09, 0.5, 0.085, 2200, 6800, 0.5, "bandpass", 0.07);
        this.tone(0.06, 0.55, 0.014, 2400, 7600, "sine", 0.12);
        break;
      case "tv-off":
        this.hiss(0, 0.025, 0.26, 1500, 900, 1.3);
        this.tone(0.02, 0.38, 0.06, 1900, 70);
        this.hiss(0.05, 0.3, 0.05, 5200, 900, 0.7);
        this.tone(0.4, 0.11, 0.1, 84, 52);
        break;
      case "tv-tune":
        this.hiss(0, 0.018, 0.24, 1900, 1300, 1.8);
        this.hiss(0.02, 0.2, 0.085, 3200, 4600, 0.4, "bandpass", 0.012);
        break;
      case "cartridge-in":
        this.hiss(0, 0.16, 0.05, 900, 1700, 0.8, "bandpass", 0.06);
        this.chip(0, 140);
        // The cartridge seats at 1.11 s, then the machine starts up.
        this.hiss(0.86, 0.25, 0.06, 1500, 800, 1, "bandpass", 0.12);
        this.hiss(1.11, 0.04, 0.32, 1100, 600, 1.1);
        this.tone(1.11, 0.12, 0.26, 130, 58);
        this.chip(1.19, 523);
        this.chip(1.3, 784);
        break;
      case "cartridge-out":
        this.hiss(0, 0.02, 0.24, 1700, 1200, 1.6);
        this.chip(0, 392);
        this.chip(0.08, 262);
        this.hiss(0.72, 0.03, 0.26, 1300, 800, 1.1);
        this.tone(0.72, 0.09, 0.17, 105, 64);
        this.hiss(0.76, 0.26, 0.055, 800, 1700, 1, "bandpass", 0.08);
        break;
      case "disc-in":
      case "disc-out": {
        // The loading motor, pitched up on the way in and down on the way out.
        const [from, to] = cue === "disc-in" ? [74, 108] : [108, 78];
        this.tone(0, 0.36, 0.035, from, to, "sawtooth", 0.05);
        this.hiss(0, 0.36, 0.055, from * 13, to * 13, 1.6, "bandpass", 0.05);
        break;
      }
      case "disc-seat":
        this.hiss(0, 0.026, 0.24, 1500, 900, 1.4);
        this.tone(0, 0.08, 0.17, 150, 78);
        // The disc spins up to speed.
        this.tone(0.07, 0.62, 0.014, 210, 760, "triangle", 0.25);
        this.hiss(0.07, 0.6, 0.02, 700, 3000, 1.4, "bandpass", 0.28);
        break;
      case "disc-down":
        this.hiss(0, 0.018, 0.16, 4300, 3400, 2.4);
        this.hiss(0.05, 0.014, 0.08, 5000, 4200, 2.6);
        break;
      case "mug-up":
        this.tone(0, 0.16, 0.05, 1480, 1440);
        this.tone(0, 0.1, 0.025, 3150, 3100);
        this.hiss(0, 0.02, 0.09, 2600, 2000, 2);
        break;
      case "mug-down":
        this.tone(0, 0.06, 0.13, 210, 130);
        this.tone(0, 0.12, 0.045, 1240, 1210);
        this.hiss(0, 0.025, 0.14, 1900, 1300, 1.6);
        break;
      case "sip":
        this.hiss(0, 0.42, 0.07, 1300, 3400, 2.4, "bandpass", 0.16);
        this.hiss(0.04, 0.36, 0.035, 5200, 7000, 1.2, "bandpass", 0.12);
        // Then a swallow.
        this.tone(0.62, 0.09, 0.06, 190, 105, "sine", 0.02);
        break;
      case "thunder":
        this.hiss(0, 3.4, 0.62, 190, 62, 0.6, "lowpass", 0.35);
        this.hiss(0.7, 2.6, 0.4, 120, 48, 0.8, "lowpass", 0.5);
        break;
      case "step-wood":
      case "step-rug":
      case "step-cushion": {
        // Alternate the feet slightly and vary each step, so a long walk
        // doesn't turn into a metronome.
        this.foot = 1 - this.foot;
        const pitch = (this.foot ? 1 : 0.9) * (0.94 + Math.random() * 0.12);
        const force = 0.85 + Math.random() * 0.3;
        if (cue === "step-wood") {
          this.tone(0, 0.075, 0.12 * force, 128 * pitch, 68 * pitch);
          this.hiss(0, 0.035, 0.08 * force, 900 * pitch, 480 * pitch, 1.1);
          this.hiss(0.055, 0.03, 0.028 * force, 1700 * pitch, 1100, 1.2);
        } else if (cue === "step-rug") {
          this.tone(0, 0.07, 0.085 * force, 96 * pitch, 58 * pitch);
          this.hiss(0, 0.07, 0.05 * force, 460 * pitch, 260, 0.7);
        } else {
          this.tone(0, 0.11, 0.075 * force, 82 * pitch, 48 * pitch);
          this.hiss(0, 0.17, 0.045 * force, 700, 300, 0.6, "bandpass", 0.04);
        }
        break;
      }
    }
  }

  private chip(at: number, pitch: number) {
    this.tone(at, pitch < 200 ? 0.062 : 0.22, 0.035, pitch, pitch, "square");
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

  private startRain({ ctx, noise, rain }: Graph) {
    // A steady wash behind separate drops hitting the glass.
    const wash = ctx.createBufferSource(),
      low = ctx.createBiquadFilter(),
      high = ctx.createBiquadFilter(),
      soft = ctx.createGain();
    wash.buffer = noise;
    wash.loop = true;
    low.type = "lowpass";
    low.frequency.value = 2600;
    high.type = "highpass";
    high.frequency.value = 380;
    soft.gain.value = 0.055;
    wash.connect(low).connect(high).connect(soft).connect(rain);
    const length = ctx.sampleRate * 3.7;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let drop = 0; drop < 150; drop++) {
      const start = Math.floor(Math.random() * (length - 2000));
      const hz = 900 + Math.random() * 2600,
        level = 0.02 + Math.random() ** 3 * 0.11;
      for (let i = 0; i < 1200; i++) {
        const t = i / ctx.sampleRate;
        data[start + i] +=
          level *
          Math.min(1, i / 20) *
          Math.exp(-t * 260) *
          Math.sin(2 * Math.PI * hz * t);
      }
    }
    const drops = ctx.createBufferSource();
    drops.buffer = buffer;
    drops.loop = true;
    drops.connect(rain);
    wash.start();
    drops.start();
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

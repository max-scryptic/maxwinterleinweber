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
  rain: GainNode;
  noise: AudioBuffer;
};

// Everything in the studio except the CD player, the TV and the desk
// keyboard.
export class StudioSound {
  private graph?: Graph;
  private audible;
  private shower = 0;
  constructor(sound = true, effects = true) {
    this.audible = { sound, effects, hidden: false };
  }
  private foot = 0;

  use(ctx: BaseAudioContext) {
    if (this.graph?.ctx === ctx) return;
    this.shower = 0;
    const effects = ctx.createGain();
    effects.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const rain = ctx.createGain();
    rain.gain.value = 0;
    rain.connect(effects);
    this.graph = { ctx, effects, rain, noise };
    this.startRain(this.graph);
    effects.gain.value = this.level;
  }

  private get level() {
    const { sound, effects, hidden } = this.audible;
    return sound && !hidden && effects ? 1 : 0;
  }

  setAudible(change: Partial<typeof this.audible>) {
    Object.assign(this.audible, change);
    if (!this.graph) return;
    const { ctx, effects } = this.graph;
    effects.gain.setTargetAtTime(this.level, ctx.currentTime, 0.025);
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
    if (!this.graph || !this.level) return;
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
}

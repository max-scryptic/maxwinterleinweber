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
  rain: GainNode;
};

// Everything in the studio except the CD player, the TV and the desk
// keyboard.
export class StudioSound {
  private graph?: Graph;
  private audible;
  private shower = 0;
  private loading?: Promise<unknown>;
  private clips = new Map<string, AudioBuffer>();
  private lastTake = new Map<Cue, string>();
  constructor(sound = true, effects = true) {
    this.audible = { sound, effects, hidden: false };
  }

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
    this.shower = 0;
    const effects = ctx.createGain();
    effects.connect(ctx.destination);
    const rain = ctx.createGain();
    rain.gain.value = 0;
    rain.connect(effects);
    this.graph = { ctx, effects, rain };
    void this.preload();
    this.startRain();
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

  play(cue: Cue) {
    // Never queue sounds while muted. They would arrive late on unmute.
    if (!this.graph || !this.level) return;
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
}

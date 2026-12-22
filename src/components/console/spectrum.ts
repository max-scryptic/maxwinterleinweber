// Six logarithmic frequency bands, one per physical strip on the mixer.
const edges = [35, 110, 270, 650, 1600, 4200, 12500];

export function readBands(
  db: Float32Array,
  hz: number,
  levels: Float32Array,
  dt: number,
) {
  for (let i = 0; i < levels.length; i++) {
    let peak = -Infinity;
    const end = Math.min(db.length, Math.ceil(edges[i + 1] / hz));
    for (let j = Math.ceil(edges[i] / hz); j < end; j++)
      peak = Math.max(peak, db[j]);
    // A little treble compensation keeps the upper registers visible.
    const power = Math.max(0, Math.min(1, (peak + 59 + i * 2.8) / 45));
    const rate = power > levels[i] ? 38 : 9;
    levels[i] += (power - levels[i]) * (1 - Math.exp(-dt * rate));
  }
}

export class Spectrum {
  readonly levels = new Float32Array(6);
  private bins = new Float32Array(1024);
  private analyser?: AnalyserNode;
  private effects?: ReturnType<typeof mixBus>;
  private mix = flatMix;

  setMix(mix: Mix) {
    this.mix = mix;
    this.effects?.apply(mix);
  }

  clearEcho() {
    this.effects?.clearEcho();
  }

  connect(context: AudioContext, player: HTMLAudioElement) {
    if (this.analyser || context.state !== "running") return;
    const analyser = context.createAnalyser();
    analyser.fftSize = this.bins.length * 2;
    analyser.smoothingTimeConstant = 0.18;
    // Prepare nodes before taking ownership of the native audio element.
    const effects = mixBus(context, this.mix);
    const source = context.createMediaElementSource(player);
    source.connect(effects.input);
    effects.output.connect(context.destination);
    effects.output.connect(analyser);
    this.effects = effects;
    this.analyser = analyser;
  }

  sample(dt: number, playing: boolean) {
    const a = this.analyser;
    if (!playing || !a || a.context.state !== "running") {
      this.levels.fill(0);
    } else {
      a.getFloatFrequencyData(this.bins);
      readBands(this.bins, a.context.sampleRate / a.fftSize, this.levels, dt);
    }
    return this.levels;
  }
}

export const flatMix = { low: 0, high: 0, bass: 0, echo: 0 };
export type Mix = typeof flatMix;
export type Effect = keyof Mix;

// Give most of each filter's travel to the audible part of the sweep.
// At the bottom both cutoffs sit at the exact Web Audio bypass limits.
export function effectValue(id: Effect, percent: number, nyquist = 24000) {
  const t = Math.max(0, Math.min(1, percent / 100));
  switch (id) {
    case "low":
      return t === 0 ? nyquist : Math.min(nyquist, 20000 * 0.006 ** t);
    case "high":
      return t === 0 ? 0 : 25 * 240 ** t;
    case "bass":
      return 9 * t;
    case "echo":
      return 0.5 * t;
  }
}

// A single insert chain for the CD element. Sample the final mix and leave
// MIDI notes, TV audio and cartridge sounds on their existing paths.
export function mixBus(ctx: BaseAudioContext, initial: Mix) {
  const low = ctx.createBiquadFilter(),
    high = ctx.createBiquadFilter(),
    bass = ctx.createBiquadFilter();
  low.type = "lowpass";
  high.type = "highpass";
  low.Q.value = high.Q.value = -3;
  bass.type = "lowshelf";
  bass.frequency.value = 135;
  const feedback = ctx.createGain(),
    wet = ctx.createGain(),
    output = ctx.createGain();
  feedback.gain.value = 0.32;
  low.connect(high).connect(bass).connect(output);
  wet.connect(output);
  function makeDelay() {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.265;
    bass.connect(delay).connect(feedback).connect(delay);
    delay.connect(wet);
    return delay;
  }
  let delay = makeDelay();
  // DelayNode has no flush API. Drop the old loop on pause or disc change
  // so the previous track cannot sound during ejection or on resume.
  function clearEcho() {
    bass.disconnect(delay);
    feedback.disconnect();
    delay.disconnect();
    delay = makeDelay();
  }
  function apply(mix: Mix, instant = false) {
    const write = (param: AudioParam, value: number) => {
      if (instant) param.value = value;
      else param.setTargetAtTime(value, ctx.currentTime, 0.018);
    };
    write(low.frequency, effectValue("low", mix.low, ctx.sampleRate / 2));
    write(high.frequency, effectValue("high", mix.high));
    const boost = effectValue("bass", mix.bass),
      echo = effectValue("echo", mix.echo);
    write(bass.gain, boost);
    write(wet.gain, echo);
    // Preserve headroom for the low shelf and repeats.
    write(
      output.gain,
      10 ** (-boost / 20) / (1 + echo / (1 - feedback.gain.value)),
    );
  }
  apply(initial, true);
  return { input: low, output, apply, clearEcho };
}

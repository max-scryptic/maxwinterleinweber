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

  connect(context: AudioContext, player: HTMLAudioElement) {
    if (this.analyser || context.state !== "running") return;
    const analyser = context.createAnalyser();
    analyser.fftSize = this.bins.length * 2;
    analyser.smoothingTimeConstant = 0.18;
    // Only create one source per element. Keep the output direct so the
    // analyser never changes the audio or picks up unrelated UI sounds.
    const source = context.createMediaElementSource(player);
    source.connect(context.destination);
    source.connect(analyser);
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

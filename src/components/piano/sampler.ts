// The Salamander recordings are spaced three semitones apart. Keep decoded
// buffers local to this instrument and never start audio on page load.
function nearest(note: number) {
  const root = Math.round(note / 3) * 3;
  const pitch = ["C", "Ds", "Fs", "A"][(root % 12) / 3];
  return { root, url: `/piano/${pitch}${Math.floor(root / 12) - 1}.mp3` };
}

export class Sampler {
  private context?: AudioContext;
  private generation = 0;
  private buffers = new Map<number, Promise<AudioBuffer>>();
  private voices = new Map<number, () => void>();

  constructor(private onError: () => void) {}

  private load(ctx: AudioContext, note: number) {
    const { root, url } = nearest(note);
    let pending = this.buffers.get(root);
    if (!pending) {
      pending = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error("Sample unavailable");
          return response.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .catch((error) => {
          this.buffers.delete(root);
          throw error;
        });
      this.buffers.set(root, pending);
    }
    return pending;
  }

  warm(note: number) {
    if (!window.AudioContext) return;
    const ctx = (this.context ??= new AudioContext());
    for (let i = 0; i <= 12; i += 3)
      void this.load(ctx, note + i).catch(() => {});
  }

  async play(note: number) {
    this.release(note);
    try {
      const ctx = (this.context ??= new AudioContext());
      const generation = this.generation;
      let released = false;
      const cancel = () => {
        released = true;
      };
      this.voices.set(note, cancel);
      const [buffer] = await Promise.all([this.load(ctx, note), ctx.resume()]);
      if (
        generation !== this.generation ||
        ctx.state === "closed" ||
        (released && this.voices.has(note))
      )
        return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 2 ** ((note - nearest(note).root) / 12);
      const gain = ctx.createGain();
      gain.gain.value = 0.75;
      source.connect(gain).connect(ctx.destination);
      const start = ctx.currentTime;
      source.start();
      const release = () => {
        const time = Math.max(start + 0.095, ctx.currentTime);
        gain.gain.setTargetAtTime(0, time, 0.083);
        source.stop(time + 0.55);
      };
      if (released) release();
      else this.voices.set(note, release);
    } catch {
      this.onError();
    }
  }

  release(note: number) {
    this.voices.get(note)?.();
    this.voices.delete(note);
  }

  stop() {
    this.generation++;
    for (const note of this.voices.keys()) this.release(note);
  }

  dispose() {
    this.stop();
    void this.context?.close();
    this.buffers.clear();
  }
}

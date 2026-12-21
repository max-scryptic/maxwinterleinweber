// Render a short electric piano note into a local mono PCM file on first use.
// A media element can start in the tap gesture, independently of Web Audio
// suspension and the silent-switch policy for Web Audio on mobile browsers.
export function pianoTone(index: number) {
  const rate = 22050;
  const count = Math.round(rate * 1.6);
  const data = new ArrayBuffer(44 + count * 2);
  const wav = new DataView(data);
  wav.setUint32(0, 0x52494646); // RIFF
  wav.setUint32(4, data.byteLength - 8, true);
  wav.setUint32(8, 0x57415645); // WAVE
  wav.setUint32(12, 0x666d7420); // fmt
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, rate, true);
  wav.setUint32(28, rate * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  wav.setUint32(36, 0x64617461); // data
  wav.setUint32(40, 2 * count, true);
  const hz = 440 * 2 ** ((index - 9) / 12);
  for (let i = 0; i < count; i++) {
    const t = i / rate,
      phase = 2 * Math.PI * hz * t;
    const envelope =
      Math.min(1, t * 190, (count - i) / 1000) * Math.exp(-2.45 * t);
    const wave =
      Math.sin(phase) +
      0.34 * Math.sin(phase * 2.002) * Math.exp(-3 * t) +
      0.22 * Math.sin(phase * 3.01) * Math.exp(-9 * t);
    wav.setInt16(44 + i * 2, Math.round(18500 * envelope * wave), true);
  }
  return new Blob([data], { type: "audio/wav" });
}

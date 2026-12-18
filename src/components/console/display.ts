import { CanvasTexture, SRGBColorSpace } from "three";

// Paint at low resolution so the sunset has a stepped, pixel-art silhouette.
export function display(font: string, title: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 540;
  const c = canvas.getContext("2d")!;
  c.scale(3, 3);
  const sky = c.createLinearGradient(0, 0, 0, 170);
  ["#171335", "#362165", "#a44598", "#ff8268", "#ffc376"].forEach((color, i) =>
    sky.addColorStop(i / 4, color),
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, 256, 180);
  for (let i = 0; i < 84; i++) {
    const x = (i * 73) % 256,
      y = (i * i * 11) % 97;
    c.fillStyle = i % 3 ? "#ffdda999" : "#fff";
    c.fillRect(x, y, 1, 1);
    if (i % 11 === 1) {
      c.fillRect(x - 2, y, 5, 1);
      c.fillRect(x, y - 2, 1, 5);
    }
  }
  c.fillStyle = "#fff4ae";
  for (let y = -30; y <= 30; y++) {
    const w = Math.round(Math.sqrt(900 - y * y) / 1.22);
    if (y < 0 || y % 5 > 0) c.fillRect(128 - w, 108 + y, w * 2, 1);
  }
  c.fillStyle = "#ffac91";
  for (const [x, y, w] of [
    [0, 89, 62],
    [26, 87, 18],
    [65, 94, 42],
    [172, 86, 64],
    [187, 84, 23],
    [231, 75, 25],
  ])
    c.fillRect(x, y, w, 1);
  const layers = ["#bb4b79", "#723572", "#432356", "#201737", "#110e24"];
  layers.forEach((color, i) => {
    c.fillStyle = color;
    for (let x = 0; x < 256; x++) {
      const wave =
        Math.sin(x * 0.051 + i * 5) * 9 +
        Math.sin(x * 0.13 + i) * 3 +
        Math.cos(x * 0.4) * 1.5;
      const y = Math.floor(124 + 13 * i - Math.abs(x - 128) * 0.32 + wave);
      c.fillRect(x, y, 1, 180 - y);
      if (i >= 3 && x % 5 === 0) {
        const height = 3 + Math.floor(12 * (1 + Math.sin(x * x)));
        for (let j = 1; j <= height; j++) {
          const r = Math.floor(j * 0.18);
          c.fillRect(x - r, y + j - height, 2 * r + 1, 1);
        }
      }
    }
  });
  c.font = Math.min(13, Math.floor(222 / title.length)) + "px " + font;
  c.textAlign = "center";
  c.fillStyle = "#502053";
  c.fillText(title, 128, 57);
  c.fillStyle = "#fff8d9";
  c.fillText(title, 128, 55);
  c.fillStyle = "#110f2b32";
  for (let i = 0; i < 180; i++) c.fillRect(0, i, 256, 0.4);
  const edge = c.createRadialGradient(128, 90, 68, 128, 90, 151);
  edge.addColorStop(0, "#120c2300");
  edge.addColorStop(1, "#060419bc");
  c.fillStyle = edge;
  c.fillRect(0, 0, 256, 180);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

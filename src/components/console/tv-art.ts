import { channels } from "@/lib/channels";
import { art } from "./shapes";

const channelColors = ["#ff9959", "#c6a5ff", "#72f1d5"];

// A faint window reflection on the curved glass while the tube is dark.
export function standbyGlass() {
  return art(256, 144, (c) => {
    c.beginPath();
    c.roundRect(0, 0, 256, 144, 13);
    c.clip();
    const glass = c.createRadialGradient(78, 28, 4, 120, 68, 142);
    glass.addColorStop(0, "#302e45");
    glass.addColorStop(0.68, "#161628");
    glass.addColorStop(1, "#090914");
    c.fillStyle = glass;
    c.fillRect(0, 0, 256, 144);
    const reflection = c.createLinearGradient(0, 0, 0, 116);
    reflection.addColorStop(0, "#9dc2ff24");
    reflection.addColorStop(1, "#9dc2ff00");
    c.fillStyle = reflection;
    c.transform(1, 0, -0.45, 1, 0, 0);
    for (const x of [24, 55, 86]) c.fillRect(x, 0, 28, 116);
  });
}

export function stationArt(index: number, portrait: HTMLImageElement) {
  const channel = channels[index];
  const accent = channelColors[index];
  return art(512, 288, (c) => {
    c.scale(2, 2);
    // The square channel photos have dark corners baked in. Fade inside
    // their circular crop and extend the night sky across the rest of the CRT.
    const x = index === 0 ? 203 : 190;
    c.drawImage(portrait, x - 84, -12, 168, 168);
    const fade = c.createRadialGradient(x, 72, 59, x, 72, 82);
    fade.addColorStop(0, "#000");
    fade.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = fade;
    c.fillRect(0, 0, 256, 144);
    c.globalCompositeOperation = "destination-over";
    let seed = 102;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 100; i++) {
      const sx = Math.floor(random() * 256);
      const sy = Math.floor(random() * 144);
      c.fillStyle = i % 5 ? "#fffde77a" : accent;
      c.fillRect(sx, sy, 1, 1);
      if (i % 10 === 0 && (sx > 140 || sy < 9 || sy > 98)) {
        c.fillRect(sx - 2, sy, 5, 1);
        c.fillRect(sx, sy - 2, 1, 5);
      }
    }
    const sky = c.createLinearGradient(0, 144, 62, 0);
    sky.addColorStop(0, ["#c14938", "#8654cb", "#136d90"][index]);
    sky.addColorStop(0.55, "#151032");
    sky.addColorStop(1, "#462975");
    c.fillStyle = sky;
    c.fillRect(0, 0, 256, 144);
    c.globalCompositeOperation = "source-over";

    c.fillStyle = accent;
    c.fillRect(15, 14, 44, 16);
    c.font = "bold 11px monospace";
    c.fillStyle = "#17152b";
    c.fillText("CH 0" + (index + 1), 20, 26);
    c.fillStyle = "#fff4cf";
    c.fillText(channel.topic.toUpperCase(), 65, 26);

    const lines = channel.name.split(/ (?=[^ ]+$)/);
    c.font = "italic 900 32px Arial,sans-serif";
    c.lineWidth = 4;
    c.lineJoin = "round";
    c.strokeStyle = "#18102e";
    lines.forEach((line, i) => {
      const y = lines.length === 1 ? 77 : 61 + i * 29;
      c.strokeText(line, 14, y, 120);
      c.fillStyle = "#18102e";
      c.fillText(line, 14, y + 2, 120);
      c.fillStyle = i === 0 ? "#fff9e8" : accent;
      c.fillText(line, 14, y, 120);
    });

    c.fillStyle = "#ed2639";
    c.beginPath();
    c.roundRect(16, 101, 64, 22, 5);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(25, 106);
    c.lineTo(34, 112);
    c.lineTo(25, 118);
    c.fill();
    c.font = "bold 13px monospace";
    c.fillText("PLAY", 40, 117);

    c.fillStyle = "#0e0d3638";
    for (let y = 0; y < 144; y += 2) c.fillRect(0, y, 256, 0.5);
    const edge = c.createRadialGradient(128, 72, 70, 128, 72, 150);
    edge.addColorStop(0, "#12102200");
    edge.addColorStop(1, "#120b2599");
    c.fillStyle = edge;
    c.fillRect(0, 0, 256, 144);
    c.globalCompositeOperation = "destination-in";
    c.beginPath();
    c.roundRect(0, 0, 256, 144, 13);
    c.fillStyle = "black";
    c.fill();
  });
}

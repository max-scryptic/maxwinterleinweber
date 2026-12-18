import { art } from "./shapes";

// A pixel panorama behind the island. Water, lit windows and the sky
// share a seed so changing the time of day keeps the same skyline.
export function harbor(aspect: number, night: boolean) {
  const h = 474,
    w = Math.round(h * aspect);
  return art(w, h, (c) => {
    let seed = 127;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const horizon = aspect < 0.9 ? 133 : 153;
    const sky = night
      ? ["#090d2b", "#151746", "#292360", "#523375", "#9c528c", "#e68990"]
      : ["#211b4d", "#413270", "#864c88", "#d56e86", "#ff996f", "#ffd18b"];
    const water = night
      ? ["#443768", "#29285c", "#151c43", "#0c112d"]
      : ["#a45477", "#50356a", "#272653", "#111735"];
    function bands(y: number, height: number, colors: string[]) {
      const g = c.createLinearGradient(0, y, 0, y + height);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      c.fillStyle = g;
      c.fillRect(0, y, w, height);
    }
    bands(0, horizon, sky);
    bands(horizon, h - horizon, water);
    for (let i = 0; i < w * 0.3; i++) {
      c.fillStyle = i % 8 ? "#fff1cba0" : "#ffd6ae";
      c.fillRect(Math.floor(rand() * w), Math.floor(rand() * 95), 1, 1);
    }
    const sun = Math.round(w * 0.74),
      r = Math.min(night ? 19 : 35, w * 0.14),
      cy = horizon - r - 19;
    const glow = c.createRadialGradient(sun, cy, 1, sun, cy, r * 3.1);
    glow.addColorStop(0, night ? "#b4dfff77" : "#ffa751dc");
    glow.addColorStop(1, "#ff946500");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, horizon);
    for (let y = -Math.floor(r); y <= r; y++) {
      if (!night && y > 5 && y % 5 === 0) continue;
      const dx = Math.round(Math.sqrt(r * r - y * y));
      c.fillStyle = night ? "#e2f6ff" : y > 8 ? "#ffe092" : "#fff7bc";
      c.fillRect(sun - dx, cy + y, 2 * dx, 1);
    }
    for (let i = 0; i < w / 23; i++) {
      const x = rand() * w,
        y = rand() * 75 + 56;
      c.fillStyle = "#ffccbb36";
      c.fillRect(x | 0, y | 0, 50, 2);
      c.fillRect((x + 10) | 0, (y - 2) | 0, 24, 2);
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < w;) {
        const size = 6 + Math.floor(rand() * 16);
        const top =
          horizon -
          Math.floor(
            (15 + rand() ** 2 * 53) *
              (1 - layer * 0.24) *
              Math.min(1, 0.32 + Math.abs(x - sun) / 118),
          );
        c.fillStyle = (
          night
            ? ["#5a4479", "#352959", "#171735"]
            : ["#b5657b", "#644375", "#28244b"]
        )[layer];
        c.fillRect(x, top, size, horizon - top);
        c.fillRect(x + 2, top - 3, size - 5, 4);
        if (rand() > 0.74) c.fillRect(x + 3, top - 9, 1, 7);
        c.fillStyle = layer === 2 ? "#ffd29caa" : "#ffcb964d";
        for (let j = x + 2; j < x + size - 1; j += 4)
          for (let k = top + 3; k < horizon - 1; k += 4)
            if (rand() > 0.63) c.fillRect(j, k, 2, 1);
        x += size + ((rand() * 4) | 0);
      }
    }
    for (let i = 0; i < w * 3; i++) {
      const x = Math.floor(rand() * w),
        y = Math.floor(rand() ** 2 * (h - horizon));
      c.fillStyle =
        Math.abs(x - sun) < rand() * 67 && y < 105
          ? "#ffe29a92"
          : i % 3
            ? "#ffd6c224"
            : "#17143552";
      c.fillRect(x, y + horizon, Math.floor(2 + rand() * 17), 1);
    }
  });
}

import { art } from "./shapes";

function randomSource(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// The far shore is painted in strips of colour behind the nearer 3D street.
// 36 texels to a room unit. Elevations 18 to -6 cover the oblique desk view.
export function harbor(night: boolean) {
  const w = 1728,
    h = 864,
    horizon = 443;
  return art(w, h, (c) => {
    const r = randomSource(741);
    const sun = w / 2 - 42,
      cy = night ? 287 : 322;
    const sky = c.createLinearGradient(0, 110, 0, horizon);
    const colors = night
      ? ["#060c28", "#171a48", "#353070", "#794f90", "#e48393"]
      : ["#141b44", "#34396a", "#795484", "#dd7782", "#ffb16c", "#ffdb92"];
    colors.forEach((color, i) =>
      sky.addColorStop(i / (colors.length - 1), color),
    );
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      const x = Math.floor(r() * w),
        y = Math.floor(r() * 346);
      c.fillStyle = i % 6 ? "#ffe9cd88" : "#fff9e5";
      c.fillRect(x, y, 1, 1);
      if (i % 42 === 0) {
        c.fillRect(x - 1, y, 3, 1);
        c.fillRect(x, y - 2, 1, 5);
      }
    }
    const radius = night ? 27 : 43;
    const glow = c.createRadialGradient(sun, cy, 1, sun, cy, 210);
    glow.addColorStop(0, night ? "#a6e1ffc7" : "#fff493");
    glow.addColorStop(0.46, night ? "#838de454" : "#ff995483");
    glow.addColorStop(1, "#ff976000");
    c.fillStyle = glow;
    c.fillRect(sun - 210, cy - 210, 420, 420);
    for (let y = -radius; y <= radius; y++) {
      const dx = Math.round(Math.sqrt(radius ** 2 - y * y));
      c.fillStyle = night ? "#def3ff" : y > 26 ? "#ffdc87" : "#fff6c3";
      if (night || y < 12 || y % 7 !== 0)
        c.fillRect(sun - dx, cy + y, dx * 2, 1);
    }
    // Small overlapping pixel clusters with warm lower edges.
    for (let i = 0; i < 88; i++) {
      const x = Math.floor(r() * w),
        y = 155 + Math.floor(r() * 240);
      if (Math.abs(x - sun) < 100 && Math.abs(y - cy) < 36) continue;
      const width = 22 + Math.floor(r() * 136);
      for (let j = 0; j < 8; j++) {
        const dx = x + Math.floor(r() * width * 0.7),
          dy = y - Math.floor(r() * 12);
        const size = Math.floor(r() * width * 0.42) + 10;
        c.fillStyle = night ? "#bb8bce25" : "#ffca9863";
        c.fillRect(dx, dy, size, 2);
        c.fillStyle = night ? "#29245755" : "#874e7a46";
        c.fillRect(dx, dy - 4, size - 6, 4);
      }
    }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = (
        night
          ? ["#614a83", "#3f386c", "#262753"]
          : ["#cd7782", "#955d80", "#654e7b"]
      )[i];
      for (let x = 0; x < w; x += 3) {
        const rise =
          Math.sin(x * 0.026 + i * 2) * 14 +
          Math.sin(x * 0.051 + i) * 8 +
          Math.sin(x * 0.013 - i) * 22;
        const y = Math.round(389 + rise + i * 26 + r() * 4);
        c.fillRect(x, y, 3, horizon - y);
      }
    }
    const water = c.createLinearGradient(0, horizon, 0, horizon + 150);
    water.addColorStop(0, night ? "#625283" : "#d47985");
    water.addColorStop(0.55, "#373562");
    water.addColorStop(1, "#181c40");
    c.fillStyle = water;
    c.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 3600; i++) {
      const x = Math.floor(r() * w),
        y = horizon + Math.floor(r() * 148);
      c.fillStyle = Math.abs(x - sun) < r() * 92 ? "#ffdc9a99" : "#f8b0c947";
      c.fillRect(x, y, Math.floor(r() * 15) + 1, 1);
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < w;) {
        const size = 10 + Math.floor(r() * 24);
        const top =
          horizon -
          Math.round(
            (33 + r() ** 2 * 126) *
              (1 - layer * 0.195) *
              Math.min(1, 0.32 + Math.abs(x - sun) / 185),
          );
        c.fillStyle = (
          night
            ? ["#41386b", "#282752", "#171b40"]
            : ["#83577a", "#50436c", "#303056"]
        )[layer];
        c.fillRect(x, top, size, horizon - top);
        c.fillRect(x + 2, top - 4, size - 5, 5);
        if (r() > 0.56) {
          c.fillRect(x + 5, top - 10, Math.ceil(size * 0.36), 8);
          c.fillRect(x + 6, top - 24, 1, 18);
          c.fillStyle = "#ff777c";
          c.fillRect(x + 6, top - 24, 1, 2);
        }
        c.fillStyle = "#13133666";
        c.fillRect(x, top, Math.floor(size * 0.26), horizon - top);
        c.fillStyle = "#ffc79375";
        c.fillRect(x, top, size, 1);
        for (let j = 3; j < size - 2; j += 4)
          for (let y = top + 4; y < horizon; y += 5) {
            const v = r();
            if (v < 0.52) continue;
            c.fillStyle = v > 0.84 ? "#ffce94bb" : "#fcb5bd6b";
            c.fillRect(x + j, y, 2, 2);
          }
        x += size + Math.floor(r() * 4);
      }
    }
    // A trail of narrow sunset or moonlight reflections on the harbour.
    for (let i = 0; i < 195; i++) {
      const depth = Math.floor(r() * 114);
      const x = sun + Math.floor((r() - 0.5) * (42 + depth) * r());
      c.fillStyle = night ? "#b2d7ff52" : "#ffe9997c";
      c.fillRect(x, horizon + depth, 2 + Math.floor(r() * 9), 1);
    }
    // Stepped skyscrapers, a radio mast and their broken reflections.
    for (const [offset, height, width] of [
      [-243, 114, 39],
      [-177, 98, 23],
      [87, 116, 30],
      [126, 83, 36],
      [206, 133, 34],
    ]) {
      const x = w / 2 + offset;
      const y = horizon - height;
      c.fillStyle = night ? "#131732" : "#292648";
      c.fillRect(x, y, width, height);
      c.fillRect(x + 4, y - 9, width - 8, 10);
      c.fillRect(x + 8, y - 16, width - 16, 9);
      c.fillRect(x + Math.floor(width / 2), y - 36, 2, 22);
      c.fillStyle = "#ff7068";
      c.fillRect(x + Math.floor(width / 2), y - 38, 2, 2);
      c.fillStyle = night ? "#6982b4" : "#dc8d73";
      c.fillRect(x, y, 2, height);
      c.fillRect(x + 3, y - 9, 2, 10);
      for (let j = 4; j < width - 2; j += 4)
        for (let i = y + 4; i < horizon; i += 5) {
          c.fillStyle = r() > 0.62 ? "#ffce8ede" : "#7698ac60";
          c.fillRect(x + j, i, 2, 2);
        }
    }
    const mast = w / 2 + 25;
    for (let i = 0; i < 147; i++) {
      const spread = Math.floor(18 * ((147 - i) / 147) ** 2);
      c.fillStyle = i % 32 < 16 ? "#e88071" : "#ffce9b";
      for (const side of [-1, 1]) {
        c.fillRect(mast + side * spread - 1, horizon - i, 3, 1);
        if (i % 7 === 0) c.fillRect(mast - spread, horizon - i, 2 * spread, 1);
      }
    }
    c.fillStyle = "#271e40";
    c.fillRect(mast - 9, horizon - 93, 19, 7);
    c.fillStyle = "#ffb68b";
    c.fillRect(mast - 8, horizon - 91, 17, 2);
    c.fillStyle = "#ff525e";
    c.fillRect(mast - 1, horizon - 150, 3, 4);
    c.fillStyle = "#1c1c39";
    c.fillRect(0, horizon - 4, w, 5);
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(r() * w);
      c.fillStyle = r() > 0.3 ? "#ffb67f" : "#8dd7f0";
      c.fillRect(x, horizon - 3, 2, 1);
      c.globalAlpha = 0.35;
      for (let j = 2; j < r() * 65; j += 2 + Math.floor(r() * 4)) {
        c.fillRect(
          x + Math.floor((r() - 0.5) * j * 0.25),
          horizon + j,
          2 + Math.floor(r() * 5),
          1,
        );
      }
      c.globalAlpha = 1;
    }
  });
}

export function bridge(night: boolean) {
  return art(1400, 350, (c) => {
    const steel = "#191932",
      edge = night ? "#916ea2" : "#c87b70";
    const deck = 229;
    for (let x = 0; x < 1400; x++) {
      const t = Math.abs(x - 700) / 223;
      const y = Math.floor(
        t < 1 ? 189 - 124 * t * t : 65 + 149 * (1 - (2 - t) ** 2),
      );
      if (t > 1.9) continue;
      c.fillStyle = steel;
      c.fillRect(x, y, 1, 3);
      if (x % 14 === 0) c.fillRect(x, y, 1.5, deck - y);
      if (x % 7 === 0) {
        c.fillStyle = "#ffd292";
        c.fillRect(x, y - 1, 2.5, 2.5);
      }
    }
    for (const x of [477, 923]) {
      c.fillStyle = steel;
      c.fillRect(x - 7, 56, 15, 261);
      c.fillRect(x - 9, 68, 19, 7);
      c.fillRect(x - 12, 211, 25, 15);
      c.fillRect(x - 16, 285, 33, 19);
      c.fillStyle = edge;
      c.fillRect(x - 6, 57, 3, 151);
      c.fillRect(x + 2, 57, 2, 151);
      c.fillStyle = "#ff866b";
      c.fillRect(x - 6, 53, 3, 3);
      c.fillRect(x + 4, 53, 3, 3);
    }
  });
}

// Vary the masonry, window grid, blinds and lighting from one address to
// the next. Each address keeps its lights as the camera moves.
export function facade(seed: number, rows: number, night: boolean) {
  return art(48, rows * 11 + 8, (c) => {
    const random = randomSource(seed);
    const style = seed % 5;
    const wall = ["#3e3457", "#313557", "#442e4b", "#22395b", "#303051"][style];
    const dark = ["#1a1b39", "#141931", "#291c38", "#13233e", "#201c36"][style];
    const stripe = ["#ff8a72", "#7dcfdb", "#fab465", "#72edd1", "#f9849f"][
      style
    ];
    const gradient = c.createLinearGradient(0, 0, 0, c.canvas.height);
    gradient.addColorStop(0, wall);
    gradient.addColorStop(1, dark);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 48, c.canvas.height);
    const cols = style === 2 ? 3 : 4;
    const stride = 36 / cols;
    for (let j = 0; j < rows; j++) {
      const y = 6 + j * 11;
      for (let i = 0; i < cols; i++) {
        const x = 5 + i * stride;
        const chance = random();
        const light = chance > (night ? 0.43 : 0.55);
        c.fillStyle = "#0f142f";
        c.fillRect(x - 1, y - 1, stride - 2, 8);
        c.fillStyle = light
          ? chance > 0.86
            ? "#ffebad"
            : chance > 0.67
              ? "#ffab66"
              : "#87c5de"
          : "#33345a";
        c.fillRect(x, y, stride - 4, 6);
        c.fillStyle = "#2d234565";
        c.fillRect(x, y, stride - 4, random() > 0.6 ? 3 : 1);
        if (random() > 0.46) c.fillRect(x + 2, y, 1, 6);
        if (light) {
          c.fillStyle = "#ff9b5614";
          c.fillRect(x - 2, y - 2, stride, 10);
        }
      }
      if (style === 2 || style === 4) {
        c.fillStyle = dark;
        c.fillRect(2, y + 7, 42, 3);
        c.fillStyle = "#90708c";
        c.fillRect(2, y + 7, 42, 1);
      }
    }
    c.fillStyle = "#110f2b8c";
    c.fillRect(38, 0, 10, c.canvas.height);
    c.fillStyle = stripe;
    c.fillRect(1, 1, 46, 2);
    if (style === 1 || style === 3) c.fillRect(43, 4, 1, c.canvas.height - 4);
    c.fillStyle = "#ffa47688";
    c.fillRect(0, 1, 1, c.canvas.height);
  });
}

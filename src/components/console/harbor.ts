import { art } from "./shapes";

function randomSource(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// The far shore is painted in strips of colour behind the nearer 3D street.
// 36 texels to a room unit. Elevations 18 to -6 cover the oblique desk view.
export function harbor(night: boolean, sunOffset: number) {
  const w = 1728,
    h = 864,
    horizon = 486;
  return art(w, h, (c) => {
    const r = randomSource(741);
    const sun = Math.round(w / 2 - sunOffset * 36),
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
    for (let x = 0; x < w;) {
      const size = 22 + Math.floor(r() * 38),
        top = 493 + Math.floor(r() * 85);
      c.fillStyle = "#201e40";
      c.fillRect(x, top, size, h - top);
      for (let j = 4; j < size - 3; j += 5)
        for (let y = top + 6; y < 650; y += 6) {
          if (r() > 0.6) {
            c.fillStyle = r() > 0.5 ? "#f3a477" : "#71a6b5";
            c.fillRect(x + j, y, 2, 3);
          }
        }
      x += size;
    }
  });
}

// Vary the masonry, window grid, blinds and lighting from one address to
// the next. The same date always produces the same apartment block.
export function facade(
  seed: number,
  rows: number,
  lit: boolean,
  night: boolean,
) {
  return art(48, rows * 11 + 8, (c) => {
    const random = randomSource(seed);
    const style = seed % 5;
    const wall = ["#3e3457", "#313557", "#442e4b", "#22395b", "#303051"][style];
    const dark = ["#1a1b39", "#141931", "#291c38", "#13233e", "#201c36"][style];
    const stripe = lit
      ? "#91eaff"
      : ["#ff8a72", "#7dcfdb", "#fab465", "#72edd1", "#f9849f"][style];
    const gradient = c.createLinearGradient(0, 0, 0, c.canvas.height);
    gradient.addColorStop(0, lit ? "#31629a" : wall);
    gradient.addColorStop(1, lit ? "#192f61" : dark);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 48, c.canvas.height);
    const cols = style === 2 ? 3 : 4;
    const stride = 36 / cols;
    for (let j = 0; j < rows; j++) {
      const y = 6 + j * 11;
      for (let i = 0; i < cols; i++) {
        const x = 5 + i * stride;
        const chance = random();
        const light = chance > (lit ? 0.08 : night ? 0.43 : 0.55);
        c.fillStyle = "#0f142f";
        c.fillRect(x - 1, y - 1, stride - 2, 8);
        c.fillStyle = light
          ? lit
            ? "#99eaff"
            : chance > 0.86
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
          c.fillStyle = lit ? "#5bdeff20" : "#ff9b5614";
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
    if (style === 1 || style === 3 || lit)
      c.fillRect(43, 4, lit ? 3 : 1, c.canvas.height - 4);
    c.fillStyle = "#ffa47688";
    c.fillRect(0, 1, 1, c.canvas.height);
  });
}

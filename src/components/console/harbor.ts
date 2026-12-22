import { art } from "./shapes";
import type { Phase } from "./sky";

type Paint = {
  sky: string[];
  // The same sky under a full layer of cloud.
  cover: string[];
  stars: boolean;
  sun: { y: number; radius: number; disc: string; glow: [string, string] };
  // Lit edge and body of each cloud.
  cloud: [string, string];
  hills: string[];
  water: [string, string, string];
  glint: [string, string];
  trail: string;
  shore: string[];
  shade: string;
  windows: [string, string];
  tower: [string, string];
  panes: [string, string];
  quay: string;
  steel: [string, string];
};

// Lights and shadows shared by every hour except full daylight.
const evening = {
  stars: true,
  glint: ["#ffdc9a99", "#f8b0c947"],
  shade: "#13133666",
  windows: ["#ffce94bb", "#fcb5bd6b"],
  panes: ["#ffce8ede", "#7698ac60"],
  quay: "#1c1c39",
} satisfies Partial<Paint>;

const paints: Record<Phase, Paint> = {
  night: {
    ...evening,
    sky: ["#060c28", "#171a48", "#353070", "#794f90", "#e48393"],
    cover: ["#090d22", "#161b38", "#292c4c", "#474363"],
    sun: {
      y: 287,
      radius: 27,
      disc: "#def3ff",
      glow: ["#a6e1ffc7", "#838de454"],
    },
    cloud: ["#bb8bce25", "#29245755"],
    hills: ["#614a83", "#3f386c", "#262753"],
    water: ["#625283", "#373562", "#181c40"],
    trail: "#b2d7ff52",
    shore: ["#41386b", "#282752", "#171b40"],
    tower: ["#131732", "#6982b4"],
    steel: ["#191932", "#916ea2"],
  },
  sunset: {
    ...evening,
    sky: ["#141b44", "#34396a", "#795484", "#dd7782", "#ffb16c", "#ffdb92"],
    cover: ["#252a4a", "#484667", "#77617d", "#a97f89"],
    sun: {
      y: 322,
      radius: 43,
      disc: "#fff6c3",
      glow: ["#fff493", "#ff995483"],
    },
    cloud: ["#ffca9863", "#874e7a46"],
    hills: ["#cd7782", "#955d80", "#654e7b"],
    water: ["#d47985", "#373562", "#181c40"],
    trail: "#ffe9997c",
    shore: ["#83577a", "#50436c", "#303056"],
    tower: ["#292648", "#dc8d73"],
    steel: ["#191932", "#c87b70"],
  },
  sunrise: {
    ...evening,
    stars: false,
    sky: ["#3f5591", "#7583b8", "#b7a0c6", "#f0b2b4", "#ffd6a8", "#fff1c8"],
    cover: ["#59617f", "#7e809c", "#a598aa", "#c9b0b0"],
    sun: {
      y: 356,
      radius: 37,
      disc: "#fffbe2",
      glow: ["#fffad0", "#ffd0a080"],
    },
    cloud: ["#fff0dc85", "#c48fae55"],
    hills: ["#cfa3b4", "#a488ad", "#7d77a2"],
    water: ["#e8b3ae", "#8180ac", "#3d4877"],
    glint: ["#fff2c4aa", "#ffd9d64d"],
    trail: "#fff3c08c",
    shore: ["#a98aa8", "#7c7499", "#545783"],
    tower: ["#4a4c78", "#f0b39a"],
    steel: ["#2a2d50", "#d98f80"],
  },
  day: {
    stars: false,
    sky: ["#2f74c4", "#4c93d8", "#7ab8e8", "#b0dbf0", "#e4f2ee"],
    cover: ["#7f8ea2", "#97a5b5", "#b1bcc6", "#ccd2d5"],
    sun: {
      y: 205,
      radius: 30,
      disc: "#fffdeb",
      glow: ["#fff8d0d0", "#ffffff38"],
    },
    cloud: ["#ffffffb8", "#d3e4f28c"],
    hills: ["#8fb0c8", "#7196b4", "#5b829f"],
    water: ["#66a6c9", "#3f7dab", "#275680"],
    glint: ["#ffffffb0", "#d5efff57"],
    trail: "#ffffff70",
    shore: ["#93abc4", "#7189a8", "#586f90"],
    shade: "#1f386050",
    windows: ["#e2f2ffbb", "#a5c6dd80"],
    tower: ["#48617f", "#dcecf7"],
    panes: ["#e6f5ffc8", "#9cc4de80"],
    quay: "#3b4f6b",
    steel: ["#34496b", "#cf7762"],
  },
};

function randomSource(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// The far shore is painted in strips of colour behind the nearer 3D street.
// 36 texels to a room unit. Elevations 18 to -6 cover the oblique desk view.
export function harbor(phase: Phase, cloudy: boolean) {
  const paint = paints[phase];
  const w = 1728,
    h = 864,
    horizon = 443;
  return art(w, h, (c) => {
    const r = randomSource(741);
    const sun = w / 2 - 42,
      cy = paint.sun.y;
    const sky = c.createLinearGradient(0, 110, 0, horizon);
    const colors = cloudy ? paint.cover : paint.sky;
    colors.forEach((color, i) =>
      sky.addColorStop(i / (colors.length - 1), color),
    );
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      const x = Math.floor(r() * w),
        y = Math.floor(r() * 346);
      if (cloudy || !paint.stars) continue;
      c.fillStyle = i % 6 ? "#ffe9cd88" : "#fff9e5";
      c.fillRect(x, y, 1, 1);
      if (i % 42 === 0) {
        c.fillRect(x - 1, y, 3, 1);
        c.fillRect(x, y - 2, 1, 5);
      }
    }
    const { radius, disc } = paint.sun;
    // Behind a full layer of cloud only a pale patch is left of the sun.
    if (cloudy) c.globalAlpha = 0.24;
    const glow = c.createRadialGradient(sun, cy, 1, sun, cy, 210);
    glow.addColorStop(0, paint.sun.glow[0]);
    glow.addColorStop(0.46, paint.sun.glow[1]);
    glow.addColorStop(1, paint.stars ? "#ff976000" : "#ffffff00");
    c.fillStyle = glow;
    c.fillRect(sun - 210, cy - 210, 420, 420);
    c.globalAlpha = 1;
    for (let y = -radius; y <= radius && !cloudy; y++) {
      const dx = Math.round(Math.sqrt(radius ** 2 - y * y));
      const low = phase === "sunset";
      c.fillStyle = low && y > 26 ? "#ffdc87" : disc;
      if (!low || y < 12 || y % 7 !== 0)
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
        c.fillStyle = cloudy ? paint.cover[3] + "70" : paint.cloud[0];
        c.fillRect(dx, dy, size, 2);
        c.fillStyle = cloudy ? paint.cover[1] + "80" : paint.cloud[1];
        c.fillRect(dx, dy - 4, size - 6, 4);
      }
    }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = paint.hills[i];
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
    water.addColorStop(0, paint.water[0]);
    water.addColorStop(0.55, paint.water[1]);
    water.addColorStop(1, paint.water[2]);
    c.fillStyle = water;
    c.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 3600; i++) {
      const x = Math.floor(r() * w),
        y = horizon + Math.floor(r() * 148);
      const near = r() * 92;
      c.fillStyle = paint.glint[Number(cloudy || !(Math.abs(x - sun) < near))];
      c.fillRect(x, y, Math.floor(r() * 15) + 1, 1);
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < w; ) {
        const size = 10 + Math.floor(r() * 24);
        const top =
          horizon -
          Math.round(
            (33 + r() ** 2 * 126) *
              (1 - layer * 0.195) *
              Math.min(1, 0.32 + Math.abs(x - sun) / 185),
          );
        c.fillStyle = paint.shore[layer];
        c.fillRect(x, top, size, horizon - top);
        c.fillRect(x + 2, top - 4, size - 5, 5);
        if (r() > 0.56) {
          c.fillRect(x + 5, top - 10, Math.ceil(size * 0.36), 8);
          c.fillRect(x + 6, top - 24, 1, 18);
          c.fillStyle = "#ff777c";
          c.fillRect(x + 6, top - 24, 1, 2);
        }
        c.fillStyle = paint.shade;
        c.fillRect(x, top, Math.floor(size * 0.26), horizon - top);
        c.fillStyle = "#ffc79375";
        c.fillRect(x, top, size, 1);
        for (let j = 3; j < size - 2; j += 4)
          for (let y = top + 4; y < horizon; y += 5) {
            const v = r();
            if (v < 0.52) continue;
            c.fillStyle = paint.windows[Number(v <= 0.84)];
            c.fillRect(x + j, y, 2, 2);
          }
        x += size + Math.floor(r() * 4);
      }
    }
    // A trail of narrow sunset or moonlight reflections on the harbour.
    for (let i = 0; i < 195; i++) {
      const depth = Math.floor(r() * 114);
      const x = sun + Math.floor((r() - 0.5) * (42 + depth) * r());
      const width = 2 + Math.floor(r() * 9);
      if (cloudy) continue;
      c.fillStyle = paint.trail;
      c.fillRect(x, horizon + depth, width, 1);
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
      c.fillStyle = paint.tower[0];
      c.fillRect(x, y, width, height);
      c.fillRect(x + 4, y - 9, width - 8, 10);
      c.fillRect(x + 8, y - 16, width - 16, 9);
      c.fillRect(x + Math.floor(width / 2), y - 36, 2, 22);
      c.fillStyle = "#ff7068";
      c.fillRect(x + Math.floor(width / 2), y - 38, 2, 2);
      c.fillStyle = paint.tower[1];
      c.fillRect(x, y, 2, height);
      c.fillRect(x + 3, y - 9, 2, 10);
      for (let j = 4; j < width - 2; j += 4)
        for (let i = y + 4; i < horizon; i += 5) {
          c.fillStyle = paint.panes[Number(r() <= 0.62)];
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
    c.fillStyle = paint.quay;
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
    // Low cloud takes the colour out of the hills and the water.
    if (cloudy) {
      c.globalAlpha = 0.52;
      c.fillStyle = paint.cover[2];
      c.fillRect(0, 0, w, h);
    }
  });
}

export function bridge(phase: Phase) {
  return art(1400, 350, (c) => {
    const [steel, edge] = paints[phase].steel;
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
        c.fillStyle = phase === "day" ? "#e6eef4" : "#ffd292";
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
export function facade(seed: number, rows: number, phase: Phase) {
  const day = phase === "day";
  return art(48, rows * 11 + 8, (c) => {
    const random = randomSource(seed);
    const style = seed % 5;
    const wall = (
      day
        ? ["#9a8498", "#7b90b0", "#ab8a88", "#749bb0", "#8a8ca3"]
        : ["#3e3457", "#313557", "#442e4b", "#22395b", "#303051"]
    )[style];
    const dark = (
      day
        ? ["#665d7b", "#546a8b", "#785c69", "#50728a", "#5e6078"]
        : ["#1a1b39", "#141931", "#291c38", "#13233e", "#201c36"]
    )[style];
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
        const light =
          chance >
          { night: 0.43, sunset: 0.55, sunrise: 0.62, day: 0.93 }[phase];
        c.fillStyle = day ? "#33435f" : "#0f142f";
        c.fillRect(x - 1, y - 1, stride - 2, 8);
        c.fillStyle = light
          ? chance > 0.86
            ? "#ffebad"
            : chance > 0.67
              ? "#ffab66"
              : "#87c5de"
          : day
            ? chance > 0.4
              ? "#a9cfe3"
              : "#7fa6c1"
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
    c.fillStyle = day ? "#22304f66" : "#110f2b8c";
    c.fillRect(38, 0, 10, c.canvas.height);
    c.fillStyle = stripe;
    c.fillRect(1, 1, 46, 2);
    if (style === 1 || style === 3) c.fillRect(43, 4, 1, c.canvas.height - 4);
    c.fillStyle = "#ffa47688";
    c.fillRect(0, 1, 1, c.canvas.height);
  });
}

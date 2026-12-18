// Draw once per visit. No second animation loop behind the interactive city.
export function paintSky(canvas: HTMLCanvasElement) {
  canvas.width = 1800;
  canvas.height = 1100;
  const ctx = canvas.getContext("2d")!;
  let seed = 714;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  ctx.fillStyle = "#050817";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  function glow(x: number, y: number, radius: number, color: string) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // A diffuse bank of indigo dust running behind the skyline.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 22; i++) {
    const x = ((i + random()) / 22) * canvas.width;
    const y = 800 - x * 0.29 + (random() - 0.5) * 280;
    glow(x, y, 175 + random() * 215, i % 3 ? "#473aaf40" : "#4667a64a");
  }
  for (let i = 0; i < 1400; i++) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const size = 0.55 + random() ** 5 * 1.8;
    ctx.globalAlpha = 0.25 + random() * 0.65;
    if (size > 2) glow(x, y, size * 6, "#89aaff85");
    ctx.fillStyle = "#e3eeff";
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  shade.addColorStop(0, "#030615b0");
  shade.addColorStop(0.37, "transparent");
  shade.addColorStop(0.67, "transparent");
  shade.addColorStop(1, "#030615b0");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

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

  function glow(x: number, y: number, radius: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, "#a8c6ff85");
    gradient.addColorStop(1, "#a8c6ff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 1400; i++) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const size = 0.68 + random() ** 5 * 1.65;
    ctx.globalAlpha = 0.25 + random() * 0.65;
    if (size > 2) glow(x, y, size * 5);
    ctx.fillStyle = "#e3eeff";
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

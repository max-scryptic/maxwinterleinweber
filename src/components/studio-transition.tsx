import { useLayoutEffect, useRef } from "react";
import styles from "./studio-transition.module.css";

const next = {
  enter: "loading",
  reveal: "3d",
  exit: "return",
  return: "static",
} as const;

type Phase = keyof typeof next;

// A tiny canvas keeps the blocks square on phones and wide screens alike.
// The sunset colours follow the moving edge in both directions.
export function PixelWipe({
  phase,
  advance,
}: {
  phase: Phase;
  advance: (to: (typeof next)[Phase]) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      advance(next[phase]);
      return;
    }
    const cover = phase === "enter" || phase === "exit";
    const reverse = phase === "exit" || phase === "return";
    const tile = Math.ceil(Math.max(innerWidth, innerHeight) / 48);
    const w = (canvas.width = Math.ceil(innerWidth / tile));
    const h = (canvas.height = Math.ceil(innerHeight / tile));
    const start = performance.now();
    let frame: number;
    const draw = (now: number) => {
      const t = Math.min(1, (now - start) / (cover ? 300 : 380));
      ctx.clearRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const stagger = ((x * 17 + y * 31 + x * y * 7) % 23) / 23;
          const along = reverse ? 1 - x / w : x / w;
          const at = along * 0.56 + (y / h) * 0.18 + stagger * 0.26;
          const distance = (cover ? 1 : -1) * (1.12 * t - at - 0.06);
          if (distance <= -0.06) continue;
          ctx.fillStyle =
            distance > 0.06
              ? "#101426"
              : distance > 0
                ? "#463455"
                : distance > -0.035
                  ? "#b65c68"
                  : "#ffbd82";
          ctx.fillRect(x, y, 1, 1);
        }
      }
      if (t < 1) frame = requestAnimationFrame(draw);
      else advance(next[phase]);
    };
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [phase, advance]);
  return <canvas aria-hidden ref={ref} className={styles.wipe} />;
}

export function StudioLoader({ font }: { font: string }) {
  return (
    <div role="status" className={styles.loader} style={{ fontFamily: font }}>
      <svg
        aria-hidden
        viewBox="0 0 48 38"
        width="144"
        height="114"
        shapeRendering="crispEdges"
      >
        <path fill="#070916" d="M3 34h42v2H3zM7 36h34v1H7z" />
        <path
          fill="#8b6470"
          d="M5 3h39v2h2v24h-2v2H5zM17 30h14v3h4v2H13v-2h4z"
        />
        <path fill="#ffdbac" d="M4 2h37v1h2v2h1v22h-2v2H4v-1H2V4h2z" />
        <path fill="#c18e83" d="M2 26h42v3H2zM4 5h33v20H4z" />
        <path fill="#201d37" d="M5 6h31v18H5zM39 7h3v3h-3zM39 12h3v3h-3z" />
        <path fill="#53558c" d="M6 7h29v16H6z" />
        <path fill="#b56a88" d="M6 11h29v12H6z" />
        <path fill="#ff9774" d="M6 15h29v8H6z" />
        <path fill="#fff1b2" d="M18 10h5v1h1v1h1v5h-1v1h-7v-1h-1v-5h1v-1h1z" />
        <path
          fill="#2e284c"
          d="M6 15h4v-3h2v2h2v5h4v-2h4v3h3v-7h2v-3h1v3h1v3h4v-2h2v9H6z"
        />
        <path
          fill="#ffdbac"
          d="M8 17h1v1H8zm3-2h1v1h-1zm15 1h1v1h-1zm4 2h1v1h-1zm-11 1h1v1h-1z"
        />
        <path
          fill="#17172e"
          d="M6 21h5v-2h6v3h6v-1h5v-2h7v4H6zM38 18h5v1h-5zm0 2h5v1h-5z"
        />
        <path className={styles.light} fill="#71fadc" d="M39 23h3v2h-3z" />
      </svg>
      Loading studio
      <div aria-hidden className={styles.blocks}>
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ animationDelay: i * 90 + "ms" }} />
        ))}
      </div>
    </div>
  );
}

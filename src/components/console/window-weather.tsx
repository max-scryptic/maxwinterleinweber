import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshBasicMaterial, RepeatWrapping } from "three";
import { art } from "./shapes";
import type { Phase, Sky } from "./sky";
import type { StudioSound } from "./studio-sound";

const width = 1000,
  height = 530;

function drizzle() {
  return art(width, height, (c) => {
    c.fillStyle = "#10173959";
    c.fillRect(0, 0, width, height);
    for (let i = 0; i < 820; i++) {
      const x = (i * 523) % width,
        y = (i * 137 + i * i * 31) % height;
      c.fillStyle = i % 2 ? "#a4c9ff70" : "#e4bfff61";
      c.fillRect(x, y, 1, 4);
      c.fillRect(x - 1, y + 4, 1, 4);
    }
  });
}

function flakes() {
  return art(width, height, (c) => {
    c.fillStyle = "#8d9cc82e";
    c.fillRect(0, 0, width, height);
    for (let i = 0; i < 620; i++) {
      const x = (i * 523 + i * i * 7) % width,
        y = (i * 137 + i * i * 31) % height;
      c.fillStyle = i % 3 ? "#f4f7ffb0" : "#ffffffe8";
      const size = i % 7 === 0 ? 4 : i % 3 === 0 ? 3 : 2;
      c.fillRect(x, y, size, size);
    }
  });
}

// Thickest over the water, thinning towards the top of the window.
const haze: Record<Phase, string> = {
  night: "#4a4f74",
  sunrise: "#d9c3c6",
  day: "#d3dadd",
  sunset: "#b28d98",
};
function mist(phase: Phase) {
  return art(4, 256, (c) => {
    const fade = c.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, haze[phase] + "66");
    fade.addColorStop(0.55, haze[phase] + "d8");
    fade.addColorStop(1, haze[phase] + "e0");
    c.fillStyle = fade;
    c.fillRect(0, 0, 4, 256);
  });
}

// Seconds between flashes, and how long the thunder takes to arrive.
const gap = 19,
  delay = 1.9;

export function WindowWeather({
  sky: { phase, weather },
  active,
  reduced,
  fx,
}: {
  sky: Sky;
  active: boolean;
  reduced: MediaQueryList;
  fx: StudioSound;
}) {
  const kind = weather?.kind;
  const fall = useRef<MeshBasicMaterial>(null);
  const flash = useRef<MeshBasicMaterial>(null);
  const clock = useRef(0);
  const snow = kind === "snow";
  const map = useMemo(() => {
    const map = snow ? flakes() : drizzle();
    map.wrapS = map.wrapT = RepeatWrapping;
    return map;
  }, [snow]);
  const fog = useMemo(
    () => (kind === "fog" ? mist(phase) : null),
    [kind, phase],
  );
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => fog?.dispose(), [fog]);
  useEffect(() => () => fx.rain(0), [fx]);
  useFrame((_, delta) => {
    const still = reduced.matches;
    // Without a forecast, keep the occasional shower in the city view.
    if (!still && (active || weather)) clock.current += Math.min(delta, 0.2);
    const t = clock.current;
    const amount = weather
      ? weather.strength
      : active && !still
        ? Math.max(0, Math.sin((t - 13) * 0.145))
        : 0;
    if (fall.current) {
      fall.current.opacity = amount;
      fall.current.visible = amount > 0;
    }
    if (snow) map.offset.set(0.012 * Math.sin(t * 0.5) - t * 0.008, t * 0.055);
    else map.offset.set(-t * 0.04, t * 0.53);
    // Softer from inside the room than with a face to the glass.
    fx.rain(snow ? 0 : amount * (active ? 1 : 0.38));
    if (!flash.current) return;
    // Lightning swells and fades behind the cloud. It never strobes.
    const since = (t + gap - 6) % gap;
    flash.current.opacity = still
      ? 0
      : 0.34 * Math.min(1, since / 0.3) * Math.exp(-since * 1.5);
    const before = since - Math.min(delta, 0.2);
    if (!still && before < delay && since >= delay) fx.ambient("thunder");
  });
  return (
    <>
      {kind === "storm" && (
        <mesh position={[0, 6, -5.8]}>
          <planeGeometry args={[48, 30]} />
          <meshBasicMaterial
            ref={flash}
            color="#cfd6ff"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* The far shore nearly disappears. The street only fades, or its ink
          outlines would be all that is left of it. */}
      {fog &&
        [
          [-5.7, 0.8],
          [-0.2, 0.34],
        ].map(([z, opacity]) => (
          <mesh key={z} position={[0, 6.65 + z * 0.4, z]}>
            <planeGeometry args={[46, 22]} />
            <meshBasicMaterial
              map={fog}
              transparent
              opacity={opacity}
              depthWrite={false}
            />
          </mesh>
        ))}
      <mesh position={[0, 6.65, -0.18]}>
        <planeGeometry args={[34, 14]} />
        <meshBasicMaterial
          ref={fall}
          map={map}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

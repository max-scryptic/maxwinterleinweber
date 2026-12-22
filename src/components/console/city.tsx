import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Group, type CanvasTexture } from "three";
import { bridge, facade, harbor } from "./harbor";
import { overcast, type Phase, type Sky } from "./sky";
import type { StudioSound } from "./studio-sound";
import { WindowWeather } from "./window-weather";
import { back, windowFramePitch } from "./views";

function useMap(texture: CanvasTexture) {
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// The street is self-lit. Keep it independent of the desk lamp and the
// shadow map used by the much larger furniture inside.
function Brick({
  x = 0,
  y = 0,
  z = 0,
  w,
  h,
  d,
  color,
}: {
  x?: number;
  y?: number;
  z?: number;
  w: number;
  h: number;
  d: number;
  color: string;
}) {
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

// Closest roofs frame the harbour. Their depth changes the view as the
// camera swings round from the desk.
function Apartments({
  x,
  h,
  w,
  phase,
  snow,
  slope,
}: {
  x: number;
  h: number;
  w: number;
  phase: Phase;
  snow: boolean;
  slope: number;
}) {
  const map = useMap(
    useMemo(
      () => facade(Math.round(x * 10) + 200, Math.round(h * 3.1), phase),
      [x, h, phase],
    ),
  );
  const trim = {
    night: "#9d83b7",
    sunrise: "#ffc7a2",
    day: "#c79f86",
    sunset: "#faab7d",
  }[phase];
  // Snow settles on the ledges and the plant room.
  const ledge = snow ? "#e9effb" : trim;
  return (
    <group position={[x, -1.65 * slope, -1.65]} rotation={[0, -0.17, 0]}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, 0.83]} />
        <meshBasicMaterial map={map} />
      </mesh>
      <Brick y={h} w={w + 0.065} h={0.12} d={0.88} color="#191933" />
      <Brick y={h + 0.07} w={w + 0.075} h={0.029} d={0.89} color={ledge} />
      <Brick
        y={h + 0.095}
        w={w - 0.038}
        h={0.03}
        d={0.78}
        color={snow ? "#d5def2" : "#453959"}
      />
      <Brick
        x={-w * 0.15}
        y={h + 0.23}
        w={w * 0.52}
        h={0.27}
        d={0.41}
        color="#22213a"
      />
      <Brick
        x={-w * 0.15}
        y={h + 0.37}
        w={w * 0.52}
        h={snow ? 0.05 : 0.025}
        d={0.41}
        color={ledge}
      />
      <Brick
        x={w * 0.31}
        y={h + 0.59}
        w={0.026}
        h={1}
        d={0.026}
        color="#1d1832"
      />
      <Brick
        x={w * 0.31}
        y={h + 1.1}
        w={0.049}
        h={0.057}
        d={0.049}
        color="#ff6264"
      />
    </group>
  );
}

function Traffic({
  active,
  phase,
  slope,
  reduced,
}: {
  active: boolean;
  phase: Phase;
  slope: number;
  reduced: MediaQueryList;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cars = useRef<Group>(null);
  const jet = useRef<Group>(null);
  const ferry = useRef<Group>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    let timer: number | undefined;
    function start() {
      window.clearInterval(timer);
      if (active && !reduced.matches)
        timer = window.setInterval(invalidate, 65);
      invalidate();
    }
    start();
    reduced.addEventListener("change", start);
    return () => {
      window.clearInterval(timer);
      reduced.removeEventListener("change", start);
    };
  }, [active, reduced, invalidate]);
  useFrame((_, delta) => {
    if (active && !reduced.matches) elapsed.current += Math.min(delta, 0.2);
    const t = elapsed.current;
    cars.current?.children.forEach((car, i) => {
      car.position.x =
        (((t * (1.02 + (i % 3) * 0.17) + i * 4.71 + 15) % 30) - 15) *
        (i % 2 ? -1 : 1);
    });
    if (jet.current) {
      const x = ((t * 0.94 + 10) % 32) - 16;
      jet.current.position.set(x, 10.55 + x * 0.041 - slope * 3.7, -3.7);
    }
    if (ferry.current) {
      ferry.current.position.x = 12 - ((t * 0.38 + 11.2) % 24);
      ferry.current.position.y = 3.68 - 3.3 * slope + 0.03 * Math.sin(t * 1.8);
    }
  });
  const colors = [
    "#b34258",
    "#547196",
    "#d89254",
    "#89aab0",
    "#794569",
    "#de655c",
    "#438282",
  ];
  return (
    <>
      <group position={[0, 2.48 - 0.67 * slope, -0.67]}>
        <Brick w={34} h={0.23} d={0.75} color="#191933" />
        <Brick
          y={0.11}
          w={34}
          h={0.033}
          d={0.66}
          color={
            { night: "#5c5486", day: "#8a94a6" }[phase as string] ?? "#9d6883"
          }
        />
        <Brick y={0.13} z={0.3} w={34} h={0.018} d={0.025} color="#fdbca1" />
        <Brick y={-0.01} z={0.38} w={34} h={0.028} d={0.02} color="#cc805e" />
        {Array.from({ length: 13 }, (_, i) => (
          <group key={i} position={[(i - 6) * 2.46, 0, 0]}>
            {[-0.82, 0, 0.82].map((x) => (
              <Brick
                key={x}
                x={x}
                y={0.13}
                w={0.42}
                h={0.016}
                d={0.036}
                color="#fbe3c3"
              />
            ))}
            <Brick y={-1.2} w={0.21} h={2.3} d={0.41} color="#151832" />
            <Brick y={-0.19} w={0.44} h={0.16} d={0.51} color="#191933" />
            <Brick
              y={0.38}
              z={-0.3}
              w={0.024}
              h={0.58}
              d={0.024}
              color="#121630"
            />
            <Brick
              y={0.67}
              z={-0.3}
              w={0.14}
              h={0.048}
              d={0.06}
              color={phase === "day" ? "#aeb6c4" : "#ffe6a4"}
            />
          </group>
        ))}
        <group ref={cars}>
          {colors.map((color, i) => (
            <group
              key={color}
              position={[0, 0.19, i % 2 ? 0.16 : -0.13]}
              rotation={[0, i % 2 ? Math.PI : 0, 0]}
            >
              <Brick w={0.38} h={0.095} d={0.145} color={color} />
              <Brick y={0.071} w={0.212} h={0.055} d={0.122} color="#162544" />
              <Brick
                x={-0.02}
                y={0.104}
                w={0.15}
                h={0.018}
                d={0.125}
                color={color}
              />
              {[-0.117, 0.117].map((x) => (
                <Brick
                  key={x}
                  x={x}
                  y={-0.043}
                  w={0.062}
                  h={0.052}
                  d={0.16}
                  color="#121531"
                />
              ))}
              <Brick x={0.186} w={0.035} h={0.05} d={0.16} color="#fff6b0" />
              <Brick x={-0.186} w={0.035} h={0.053} d={0.16} color="#ff455b" />
            </group>
          ))}
        </group>
      </group>
      <group ref={ferry} position={[0, 0, -3.3]}>
        <Brick w={0.98} h={0.11} d={0.14} color="#251f43" />
        <Brick w={0.82} y={0.095} h={0.076} d={0.1} color="#ffc28d" />
        <Brick w={0.84} y={0.143} h={0.024} d={0.11} color="#171c38" />
        <Brick x={-0.12} w={0.41} y={0.19} h={0.071} d={0.1} color="#d59978" />
        <Brick x={0.07} w={0.065} y={0.271} h={0.13} d={0.06} color="#1c1d35" />
        <Brick x={0.97} y={-0.06} w={1.03} h={0.019} d={0.04} color="#ffba9d" />
        <Brick
          x={0.67}
          y={-0.103}
          w={0.87}
          h={0.016}
          d={0.03}
          color="#de949f"
        />
        {Array.from({ length: 7 }, (_, i) => (
          <Brick
            key={i}
            w={0.022}
            h={0.076}
            d={0.11}
            x={(i - 3) * 0.113}
            y={0.095}
            color="#392946"
          />
        ))}
      </group>
      <group ref={jet} rotation={[0, 0, 0.05]}>
        <Brick w={0.59} h={0.05} d={0.05} color="#ffd8ae" />
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[0, 0, side * 0.15]}
            rotation={[0, -side * 0.46, 0]}
          >
            <Brick w={0.085} h={0.021} d={0.34} color="#fac0a1" />
          </group>
        ))}
        <Brick x={-0.23} w={0.067} h={0.022} d={0.22} color="#ed997f" />
        <Brick
          x={-0.24}
          y={0.054}
          w={0.068}
          h={0.099}
          d={0.04}
          color="#fb7a76"
        />
        <Brick x={-1.06} w={1.44} h={0.017} d={0.01} color="#e2a1ae" />
      </group>
    </>
  );
}

const blocks = [
  [-12.7, 6.95, 1.78],
  [-11.1, 4.8, 1.29],
  [-9.67, 7.1, 1.46],
  [-8.29, 5.47, 1.15],
  [-7, 3.59, 1.3],
  [7.9, 4.06, 1.43],
  [9.41, 6.32, 1.49],
  [10.72, 5.5, 0.93],
  [12.15, 7.51, 1.74],
];

export function City({
  sky,
  active,
  fx,
}: {
  sky: Sky;
  active: boolean;
  fx: StudioSound;
}) {
  const slope = Math.tan(windowFramePitch);
  const { phase, weather } = sky;
  const cloudy = overcast(weather);
  const panorama = useMap(
    useMemo(() => harbor(phase, cloudy), [phase, cloudy]),
  );
  const suspension = useMap(useMemo(() => bridge(phase), [phase]));
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  return (
    <group position={[-11.6, 0, back]}>
      <mesh position={[0, 6 - 6 * slope, -6]}>
        <planeGeometry args={[48, 24]} />
        <meshBasicMaterial map={panorama} />
      </mesh>
      {blocks.map(([x, h, w]) => (
        <Apartments
          key={x}
          x={x}
          h={h}
          w={w}
          phase={phase}
          snow={weather?.kind === "snow"}
          slope={slope}
        />
      ))}
      <mesh position={[0, 3.5 - 1.12 * slope, -1.12]}>
        <planeGeometry args={[28, 7]} />
        <meshBasicMaterial map={suspension} alphaTest={0.16} />
      </mesh>
      <Traffic active={active} phase={phase} slope={slope} reduced={reduced} />
      <WindowWeather sky={sky} active={active} reduced={reduced} fx={fx} />
    </group>
  );
}

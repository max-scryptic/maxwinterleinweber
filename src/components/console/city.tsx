import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Group,
  RepeatWrapping,
  MeshBasicMaterial,
  type CanvasTexture,
} from "three";
import { bridge, facade, harbor } from "./harbor";
import { art } from "./shapes";
import type { StudioSound } from "./studio-sound";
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
  night,
  slope,
}: {
  x: number;
  h: number;
  w: number;
  night: boolean;
  slope: number;
}) {
  const map = useMap(
    useMemo(
      () => facade(Math.round(x * 10) + 200, Math.round(h * 3.1), night),
      [x, h, night],
    ),
  );
  const trim = night ? "#9d83b7" : "#faab7d";
  return (
    <group position={[x, -1.65 * slope, -1.65]} rotation={[0, -0.17, 0]}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, 0.83]} />
        <meshBasicMaterial map={map} />
      </mesh>
      <Brick y={h} w={w + 0.065} h={0.12} d={0.88} color="#191933" />
      <Brick y={h + 0.07} w={w + 0.075} h={0.029} d={0.89} color={trim} />
      <Brick y={h + 0.095} w={w - 0.038} h={0.03} d={0.78} color="#453959" />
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
        h={0.025}
        d={0.41}
        color={trim}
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
  night,
  slope,
  reduced,
  fx,
}: {
  active: boolean;
  night: boolean;
  slope: number;
  reduced: MediaQueryList;
  fx: StudioSound;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cars = useRef<Group>(null);
  const jet = useRef<Group>(null);
  const ferry = useRef<Group>(null);
  const rain = useRef<MeshBasicMaterial>(null);
  const elapsed = useRef(0);
  const drizzle = useMap(
    useMemo(() => {
      const map = art(1000, 530, (c) => {
        c.fillStyle = "#10173959";
        c.fillRect(0, 0, 1000, 530);
        for (let i = 0; i < 820; i++) {
          const x = (i * 523) % 1000,
            y = (i * 137 + i * i * 31) % 530;
          c.fillStyle = i % 2 ? "#a4c9ff70" : "#e4bfff61";
          c.fillRect(x, y, 1, 4);
          c.fillRect(x - 1, y + 4, 1, 4);
        }
      });
      map.wrapS = map.wrapT = RepeatWrapping;
      return map;
    }, []),
  );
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
    if (rain.current) {
      const shower =
        active && !reduced.matches
          ? Math.max(0, Math.sin((t - 13) * 0.145))
          : 0;
      rain.current.opacity = shower;
      rain.current.visible = shower > 0;
      fx.rain(shower);
      drizzle.offset.set(-t * 0.04, t * 0.53);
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
          color={night ? "#5c5486" : "#9d6883"}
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
              color="#ffe6a4"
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
      <mesh position={[0, 6.65, -0.18]}>
        <planeGeometry args={[34, 14]} />
        <meshBasicMaterial
          ref={rain}
          map={drizzle}
          transparent
          depthWrite={false}
        />
      </mesh>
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
  night,
  active,
  fx,
}: {
  night: boolean;
  active: boolean;
  fx: StudioSound;
}) {
  const slope = Math.tan(windowFramePitch);
  const panorama = useMap(useMemo(() => harbor(night), [night]));
  const suspension = useMap(useMemo(() => bridge(night), [night]));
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
        <Apartments key={x} x={x} h={h} w={w} night={night} slope={slope} />
      ))}
      <mesh position={[0, 3.5 - 1.12 * slope, -1.12]}>
        <planeGeometry args={[28, 7]} />
        <meshBasicMaterial map={suspension} alphaTest={0.16} />
      </mesh>
      <Traffic
        active={active}
        night={night}
        slope={slope}
        reduced={reduced}
        fx={fx}
      />
    </group>
  );
}

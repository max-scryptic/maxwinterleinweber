import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Group,
  LinearFilter,
  RepeatWrapping,
  MathUtils,
  MeshBasicMaterial,
  type CanvasTexture,
} from "three";
import {
  contributions,
  dateLabel,
  streetLevel,
  type Building,
  type Street,
} from "./city-layout";
import { facade, harbor } from "./harbor";
import { art } from "./shapes";
import type { StudioState } from "./studio";
import { back } from "./views";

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

function Tower({
  building,
  lit,
  night,
  index,
  reduced,
}: {
  building: Building;
  lit: boolean;
  night: boolean;
  index: number;
  reduced: MediaQueryList;
}) {
  const { width, height, seed, x } = building;
  const rows = Math.round(height * 3.1);
  const map = useMap(
    useMemo(() => facade(seed, rows, lit, night), [seed, rows, lit, night]),
  );
  const body = useRef<Group>(null);
  const roof = useRef<Group>(null);
  const current = useRef(height);
  useFrame(({ invalidate }, delta) => {
    if (!body.current || !roof.current) return;
    current.current = reduced.matches
      ? height
      : MathUtils.damp(current.current, height, 10, Math.min(delta, 0.12));
    if (Math.abs(current.current - height) < 0.005) current.current = height;
    else invalidate();
    body.current.scale.y = roof.current.position.y = current.current;
  });
  const trim = lit ? "#b3f2ff" : night ? "#8f699c" : "#eb997a";
  return (
    <group position={[x, 0, 0]} rotation={[0, -0.17, 0]} name={"day-" + index}>
      <group ref={body}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[width, 1, 0.63]} />
          <meshBasicMaterial map={map} />
        </mesh>
        <Brick
          x={width / 2}
          y={0.5}
          w={0.014}
          h={1}
          d={0.63}
          color={lit ? "#467fc5" : "#211e3b"}
        />
      </group>
      <group ref={roof}>
        <Brick w={width + 0.04} h={0.09} d={0.67} color="#161932" />
        <Brick y={0.05} w={width + 0.04} h={0.025} d={0.67} color={trim} />
        <Brick
          y={0.07}
          w={width - 0.05}
          h={0.014}
          d={0.57}
          color={lit ? "#528fd4" : "#5e4764"}
        />
        <Brick
          x={width * 0.14}
          y={0.16}
          w={width * 0.43}
          h={0.16}
          d={0.31}
          color="#23213f"
        />
        <Brick
          x={width * 0.14}
          y={0.245}
          w={width * 0.43}
          h={0.018}
          d={0.31}
          color={trim}
        />
        {seed % 3 === 0 && (
          <>
            <Brick
              x={-width * 0.26}
              y={0.32}
              w={0.028}
              h={0.57}
              d={0.028}
              color="#242038"
            />
            <Brick
              x={-width * 0.26}
              y={0.61}
              w={0.047}
              h={0.056}
              d={0.047}
              color="#ff6467"
            />
          </>
        )}
      </group>
    </group>
  );
}

function Billboard({
  building,
  width,
  slope,
}: {
  building: Building;
  width: number;
  slope: number;
}) {
  const { day, signX, x, height } = building;
  const map = useMap(
    useMemo(() => {
      const texture = art(600, 192, (c) => {
        c.fillStyle = "#161b35";
        c.fillRect(0, 0, 600, 192);
        c.strokeStyle = "#ffc590";
        c.lineWidth = 6;
        c.strokeRect(6, 6, 588, 180);
        c.textAlign = "center";
        c.font = "bold 48px monospace";
        c.fillStyle = "#ffa66e";
        c.fillText(dateLabel(day).toUpperCase(), 300, 72);
        c.font = "bold 51px monospace";
        c.fillStyle = "#fff3ca";
        c.fillText(contributions(day.count), 300, 149, 554);
        for (let y = 0; y < 192; y += 6) {
          c.fillStyle = "#18143126";
          c.fillRect(0, y, 600, 1);
        }
      });
      texture.magFilter = LinearFilter;
      return texture;
    }, [day]),
  );
  const h = width * 0.32;
  const y = streetLevel + height + 0.68;
  // Mount in front of the roof line so a taller neighbour never masks the sign.
  return (
    <group position={[signX, y - 1.08 * slope, -1.08]}>
      {[-0.14, 0.14].map((dx) => (
        <Brick
          key={dx}
          x={x - signX + dx}
          y={-0.3}
          w={0.052}
          h={0.83}
          d={0.065}
          color="#13142c"
        />
      ))}
      <Brick w={width + 0.12} h={h + 0.1} d={0.1} y={h / 2} color="#101126" />
      <mesh position={[0, h / 2, 0.06]}>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial map={map} />
      </mesh>
    </group>
  );
}

function Station({ street }: { street: Street }) {
  const {
    frame: { panel: w, rise: h },
    limit,
    offset,
    range,
    total,
  } = street;
  const map = useMap(
    useMemo(() => {
      const texture = art(710, 278, (c) => {
        c.fillStyle = "#0b1b26";
        c.fillRect(0, 0, 710, 278);
        c.textAlign = "center";
        c.font = "bold 74px monospace";
        c.fillStyle = "#83ffce";
        c.fillText("GitHub ↗", 355, range ? 84 : 166);
        if (range) {
          c.fillStyle = "#ffe1a7";
          c.font = "bold 62px monospace";
          c.fillText(range.toUpperCase(), 355, 173, 662);
          c.fillStyle = "#a5e7eb";
          c.font = "bold 54px monospace";
          c.fillText(
            "Past year · " + total.toLocaleString("en-GB"),
            355,
            247,
            657,
          );
        }
        for (let y = 0; y < 278; y += 6) {
          c.fillStyle = "#05112439";
          c.fillRect(0, y, 710, 1);
        }
      });
      texture.magFilter = LinearFilter;
      return texture;
    }, [range, total]),
  );
  const slope = Math.tan(street.frame.pitch);
  return (
    <group position={[street.frame.panelX, 0.6 + h * 0.5 + slope * 0.78, 0.78]}>
      <Brick
        z={-0.32}
        y={-h / 2 - 0.16}
        w={w * 0.88}
        h={0.34}
        d={0.38}
        color="#191831"
      />
      <Brick z={-0.29} w={w} h={h} d={0.5} color="#30253a" />
      <Brick z={-0.028} w={w * 0.99} h={h * 0.97} d={0.05} color="#8b6470" />
      <Brick z={0.001} w={w * 0.98} h={h * 0.9} d={0.04} color="#4e4052" />
      <group name="github-link">
        <Brick w={w * 0.62} h={h * 0.89} d={0.08} color="#14162c" />
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[w * 0.59, h * 0.8]} />
          <meshBasicMaterial map={map} />
        </mesh>
      </group>
      {([1, -1] as const).map((dir) => {
        const enabled = dir === 1 ? offset < limit : offset > 0;
        return (
          <group
            key={dir}
            name={"page-" + dir}
            position={[-dir * 0.4 * w, 0, 0.075]}
          >
            <Brick w={w * 0.135} h={h * 0.67} d={0.13} color="#251e33" />
            <Brick
              y={0.035}
              z={0.075}
              w={w * 0.128}
              h={h * 0.59}
              d={0.065}
              color={enabled ? "#ffbd86" : "#695769"}
            />
            <mesh
              position={[0, 0.035, 0.114]}
              rotation={[0, 0, dir === 1 ? Math.PI : 0]}
            >
              <circleGeometry args={[Math.min(w * 0.039, h * 0.166), 3, 0]} />
              <meshBasicMaterial color={enabled ? "#38223c" : "#392f43"} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Traffic({
  active,
  night,
  slope,
  reduced,
}: {
  active: boolean;
  night: boolean;
  slope: number;
  reduced: MediaQueryList;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cars = useRef<Group>(null);
  const jet = useRef<Group>(null);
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
      jet.current.position.set(x, 10.06 + x * 0.051 - slope * 3.7, -3.7);
    }
    if (rain.current) {
      const shower =
        active && !reduced.matches
          ? Math.max(0, Math.sin((t - 13) * 0.145))
          : 0;
      rain.current.opacity = shower;
      rain.current.visible = shower > 0;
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

export function City({ studio }: { studio: StudioState }) {
  const { night, street, view, highlight } = studio;
  const { frame, buildings, selected } = street;
  const slope = Math.tan(frame.pitch);
  const sun = Math.min(3.84, frame.street * 0.21);
  const panorama = useMap(useMemo(() => harbor(night, sun), [night, sun]));
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  return (
    <group position={[frame.center, 0, back]}>
      <mesh position={[0, 6 - 6 * slope, -6]}>
        <planeGeometry args={[48, 24]} />
        <meshBasicMaterial map={panorama} />
      </mesh>
      <group position={[0, streetLevel - 2.2 * slope, -2.2]}>
        <Brick y={-1.5} w={34} h={3} d={0.95} color="#161831" />
        {buildings.map((building, i) => (
          <Tower
            key={i}
            building={building}
            index={i}
            night={night}
            lit={selected === building || highlight === "day-" + i}
            reduced={reduced}
          />
        ))}
      </group>
      {selected && (
        <Billboard building={selected} width={frame.billboard} slope={slope} />
      )}
      <Traffic
        active={view === "activity"}
        night={night}
        slope={slope}
        reduced={reduced}
      />
      <Station street={street} />
    </group>
  );
}

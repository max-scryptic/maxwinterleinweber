import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Spectrum } from "./spectrum";
import type { Walker } from "./walking";
import type { Cell, ModelView } from "./model-layout";
import {
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Vector3,
} from "three";
import type { VersionId } from "@/lib/figure";
import type { TvState, View } from "./views";
import type { Track } from "@/lib/music";
import { Block } from "./shapes";
import {
  mixerSize,
  pianoKeys,
  speakerSize,
  speakerYaw,
  type Layout,
  type Point,
} from "./placement";

export function Cord({ points }: { points: Point[] }) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 46, 0.048, 6, false]} />
      <meshStandardMaterial color="#13152b" />
    </mesh>
  );
}

export type StudioState = {
  walker: Walker | null;
  model: ModelView;
  spin: React.RefObject<number>;
  selectedDay?: Cell;
  channel: number;
  tvMode: TvState["mode"];
  pressed: string | null;
  view: View;
  pan: number;
  preview: number | null;
  angle: number;
  scan: VersionId;
  onScanReady: (scan: VersionId) => void;
  night: boolean;
  highlight: string | null;
  tracks: Track[];
  track: number | null;
  readyTrack: number | null;
  onDiscReady: (index: number | null) => void;
  light: boolean;
  floorLight: boolean;
  playing: boolean;
  spectrum: Spectrum;
  failed: boolean;
  note: number | null;
};
const charcoal = "#222439";

function Speaker({
  playing,
  cones,
}: {
  playing: boolean;
  cones: React.RefObject<(Group | null)[]>;
}) {
  return (
    <>
      <Block at={[0, 0, 0]} size={speakerSize} color="#342535" radius={0.09} />
      <Block at={[0, 0, 0.72]} size={[1.51, 2.41, 0.08]} color={charcoal} />
      {[0.69, -0.36].map((y, i) => (
        <group key={y} position={[0, y, 0.77]} scale={i ? 1 : 0.55}>
          <mesh>
            <torusGeometry args={[0.53, 0.071, 6, 32]} />
            <meshStandardMaterial color="#101021" />
          </mesh>
          <group
            ref={(el) => {
              cones.current[i] = el;
            }}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.055]}>
              <cylinderGeometry args={[0.21, 0.51, 0.11, 32, 1, true]} />
              <meshStandardMaterial color={i ? "#edad54" : "#838699"} />
            </mesh>
            <mesh position={[0, 0, 0.11]} scale={[1, 1, 0.5]}>
              <sphereGeometry args={[0.225, 20, 10]} />
              <meshStandardMaterial color="#181831" />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[0.53, -1.03, 0.79]}>
        <boxGeometry args={[0.15, 0.08, 0.05]} />
        <meshBasicMaterial color={playing ? "#53ffc6" : "#e54a42"} />
      </mesh>
    </>
  );
}
function Piano({ note }: { note: number | null }) {
  return (
    <>
      <Block at={[0, -0.06, 0]} size={[3.79, 0.34, 1.69]} color={charcoal} />
      {pianoKeys.map(({ name, x, y, z, size, sharp }, i) => (
        <group name={`key-${i}`} key={name} position={[x, y, z]}>
          <Block
            at={[0, note === i ? -0.06 : 0, 0]}
            size={size}
            radius={0.02}
            color={note === i ? "#48ffdf" : sharp ? "#121524" : "#fff5db"}
          />
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Block
          key={i}
          at={[-1.58 + i * 0.29, 0.15, -0.62]}
          size={[0.22, 0.1, 0.19]}
          color={i === 1 ? "#f76654" : "#66657e"}
        />
      ))}
      <mesh position={[0.86, 0.12, -0.61]}>
        <boxGeometry args={[0.74, 0.03, 0.25]} />
        <meshBasicMaterial color="#76d3dc" />
      </mesh>
    </>
  );
}
const lights = ["#41ffbe", "#57ff98", "#d3ff67", "#ffac39", "#ff4d31"].map(
  (c) => new Color(c),
);
const unlit = new Color("#182236");

function Mixer({ meters }: { meters: React.RefObject<InstancedMesh | null> }) {
  return (
    <>
      <Block at={[0, -0.05, 0]} size={mixerSize} color="#373951" />
      <instancedMesh
        ref={meters}
        args={[undefined, undefined, 30]}
        onUpdate={(mesh: InstancedMesh) => {
          const mat = new Matrix4();
          for (let i = 0; i < 30; i++) {
            mesh.setMatrixAt(
              i,
              mat.makeTranslation(
                -1.12 + Math.floor(i / 5) * 0.441,
                0.178,
                0.09 - (i % 5) * 0.177,
              ),
            );
            mesh.setColorAt(i, unlit);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }}
      >
        <boxGeometry args={[0.32, 0.04, 0.135]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position={[-1.12 + i * 0.441, 0.17, 0]}>
          <Block
            at={[0, 0, 0.59]}
            size={[0.091, 0.031, 0.66]}
            color="#101325"
            radius={0}
          />
          <Block
            at={[0, 0.045, 0.34 + ((i * 3) % 5) * 0.12]}
            size={[0.31, 0.125, 0.19]}
            color="#e2dbcb"
          />
          <mesh position={[0, 0.083, -0.872]}>
            <cylinderGeometry args={[0.124, 0.124, 0.19, 8]} />
            <meshStandardMaterial color={i % 3 ? "#161933" : "#e55338"} />
          </mesh>
        </group>
      ))}
    </>
  );
}
function Light({ lit }: { lit: boolean }) {
  return (
    <>
      <mesh position={[0, -1.78, 0]} castShadow>
        <cylinderGeometry args={[0.61, 0.69, 0.16, 18]} />
        <meshStandardMaterial color="#253843" />
      </mesh>
      <Block at={[0, -0.72, 0]} size={[0.13, 2.1, 0.13]} color="#c68f64" />
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.54, 0.99, 1.19, 12]} />
        <meshStandardMaterial
          color="#db914a"
          emissive={lit ? "#ff9b44" : "#000000"}
        />
      </mesh>
      <mesh position={[0, -0.38, 0]}>
        <cylinderGeometry args={[0.944, 0.92, 0.08, 16]} />
        <meshBasicMaterial color={lit ? "#fff8bc" : "#935138"} />
      </mesh>
      {lit && (
        <pointLight
          position={[0, -0.56, 0.21]}
          color="#ffab50"
          intensity={10}
          distance={6}
        />
      )}
    </>
  );
}
function Notes() {
  return (
    <>
      <Block
        at={[0, 0.02, 0]}
        size={[2.49, 0.03, 2.41]}
        color="#ffe7ac"
        radius={0}
      />
      {Array.from({ length: 10 }, (_, i) => (
        <Block
          key={i}
          at={[-0.19 + (i % 3) * 0.24, 0.04, -0.88 + 0.19 * i]}
          size={[1.75 - (i % 4) * 0.26, 0.008, 0.032]}
          color="#856a73"
          radius={0}
        />
      ))}
      <group rotation={[0, 0.68, 0]}>
        <Block
          at={[-0.27, 0.12, 0.4]}
          size={[2.18, 0.104, 0.104]}
          color="#ffbb56"
        />
        <Block
          at={[-1.43, 0.12, 0.4]}
          size={[0.24, 0.105, 0.105]}
          color="#ed7357"
        />
      </group>
    </>
  );
}
function Headphones() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.24, 0]} castShadow>
        <torusGeometry args={[0.94, 0.137, 8, 28, Math.PI * 1.16]} />
        <meshStandardMaterial color="#1e1f38" />
      </mesh>
      {[-1, 1].map((x) => (
        <group
          key={x}
          position={[x * 0.86, 0.41, 0.39]}
          rotation={[0, -x * 0.24, 0]}
        >
          <Block
            at={[0, 0, 0]}
            size={[0.53, 0.81, 1.17]}
            radius={0.24}
            color="#181932"
          />
          <Block
            at={[x * 0.24, 0, 0]}
            size={[0.18, 0.71, 0.86]}
            radius={0.085}
            color="#675875"
          />
        </group>
      ))}
    </>
  );
}

export function AudioGear({
  layout: l,
  studio,
}: {
  layout: Layout;
  studio: StudioState;
}) {
  const meters = useRef<InstancedMesh>(null);
  const cones = useRef<(Group | null)[]>([]);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  useFrame((_, dt) => {
    const levels = studio.spectrum.sample(
      dt,
      studio.playing && !reduced.matches,
    );
    const leds = meters.current;
    if (leds?.instanceColor) {
      for (let i = 0; i < 30; i++) {
        const level = levels[Math.floor(i / 5)];
        leds.setColorAt(i, level * 5 > (i % 5) + 0.35 ? lights[i % 5] : unlit);
      }
      leds.instanceColor.needsUpdate = true;
    }
    cones.current.forEach((cone, i) => {
      if (!cone) return;
      const power = i
        ? Math.max(levels[0], levels[1] * 0.72)
        : Math.max(levels[4], levels[5]);
      cone.scale.z = 1 + power * power * (i ? 1.45 : 0.95);
      cone.scale.x = cone.scale.y = 1 + 0.085 * power * power;
    });
  });
  return (
    <>
      <group name="lamp" position={l.lamp}>
        <Light lit={studio.light} />
      </group>
      <group position={l.speaker} rotation={[0, speakerYaw, 0]}>
        <Speaker playing={studio.playing} cones={cones} />
      </group>
      <group position={l.mixer} rotation={[0, -0.38, 0]} scale={l.mixerScale}>
        <Mixer meters={meters} />
      </group>
      <group
        position={l.keyboard}
        rotation={[0, -0.12, 0]}
        scale={l.compact ? 0.62 : 1}
      >
        <Piano note={studio.note} />
      </group>
      <group
        position={l.compact ? [-4.79, 0, 5.3] : [-6.11, 0, 2.75]}
        rotation={[0, 0.35, 0]}
      >
        <Notes />
      </group>
      <group
        position={[l.headphones[0], 0, l.headphones[2]]}
        rotation={[0, -0.75, 0]}
      >
        <Headphones />
      </group>
      <group position={l.compact ? [3.67, 0, 5.1] : [5.67, 0, 4.68]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.27, 0.014, 0.25]}>
          <ringGeometry args={[0.46, 0.51, 26]} />
          <meshStandardMaterial color="#68383a" />
        </mesh>
        <mesh castShadow position={[0, 0.53, 0]}>
          <cylinderGeometry args={[0.47, 0.39, 1.06, 16]} />
          <meshStandardMaterial color="#f0cf9b" />
        </mesh>
        <mesh position={[0, 1.06, 0]}>
          <cylinderGeometry args={[0.39, 0.4, 0.02, 16]} />
          <meshStandardMaterial color="#311a2d" />
        </mesh>
        <mesh position={[0.48, 0.54, 0]}>
          <torusGeometry args={[0.28, 0.076, 6, 18]} />
          <meshStandardMaterial color="#f0cf9b" />
        </mesh>
      </group>
      <Cord
        points={[
          [l.speaker[0], 0.43, -1.7],
          [2.38, 0.075, -2.62],
          [1.2, 0.075, -2.39],
          [1.5, 0.075, -1.22],
        ]}
      />
      <Cord
        points={[
          [-2.07, 0.07, 1.89],
          [-2.96, 0.071, 1.39],
          [-3.49, 0.06, 0.5],
          [-2.91, 0.07, -0.7],
        ]}
      />
      {l.compact && (
        <Cord
          points={[
            [2.55, 0.19, 7.32],
            [1.96, 0.058, 7.66],
            [1.17, 0.067, 7.15],
            [1.63, 0.071, 5.49],
            [1.12, 0.076, 3.52],
            [0.87, 0.12, 2.52],
          ]}
        />
      )}
      {!l.compact && (
        <>
          <Cord
            points={[
              [-3.52, 0.15, 5.52],
              [-3.2, 0.05, 6.15],
              [-2.07, 0.05, 6.17],
              [-2.06, 0.06, 4.79],
              [-2.55, 0.1, 3.12],
            ]}
          />
          <Cord
            points={[
              [3.98, 0.071, 0.8],
              [3.23, 0.08, 1.3],
              [3.25, 0.076, 2.83],
              [2.11, 0.092, 2.59],
            ]}
          />
          <group position={[3.49, 0, 5.52]} rotation={[0, 0.19, 0]}>
            <Notes />
          </group>
        </>
      )}
    </>
  );
}

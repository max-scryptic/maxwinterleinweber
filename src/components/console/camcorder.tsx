import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Group, MathUtils, SRGBColorSpace, TextureLoader } from "three";
import { channels } from "@/lib/channels";
import { art, Block } from "./shapes";
import {
  cassettes,
  headAt,
  hinge,
  lcdY,
  lcdWidth,
  lcdHeight,
  type Tape,
} from "./tapes";
import type { Point } from "./placement";
import { floor } from "./views";

const ink = "#151525",
  graphite = "#37324a",
  chrome = "#a3a2aa";

function Print({
  at,
  size,
  reverse = false,
  text,
  color = "#fff0c8",
  background = "#1d1b32",
}: {
  at: Point;
  size: [number, number];
  reverse?: boolean;
  text: string;
  color?: string;
  background?: string;
}) {
  const map = useMemo(
    () =>
      art(480, 96, (c) => {
        c.fillStyle = background;
        c.fillRect(0, 0, 480, 96);
        c.font = "bold 60px monospace";
        c.textAlign = "center";
        c.fillStyle = color;
        c.fillText(text, 240, 69, 447);
      }),
    [background, color, text],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={at} rotation={[0, reverse ? Math.PI : 0, 0]}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} />
    </mesh>
  );
}

function Cassette({ index }: { index: number }) {
  const { color } = cassettes[index],
    channel = channels[index];
  const face = useLoader(TextureLoader, channel.avatar.src);
  return (
    <>
      <Block
        at={[0, 0, 0]}
        size={[1.98, 1.4, 0.36]}
        radius={0.08}
        color={ink}
      />
      <Block
        at={[0, 0.59, 0]}
        size={[2.04, 0.24, 0.39]}
        radius={0.04}
        color={color}
      />
      <Block
        at={[0, -0.52, 0.184]}
        size={[1.91, 0.16, 0.03]}
        color={graphite}
      />
      <Block at={[0, 0.23, 0.184]} size={[1.87, 0.42, 0.028]} color="#fff4d0" />
      <mesh position={[-0.72, 0.23, 0.205]}>
        <planeGeometry args={[0.365, 0.365]} />
        <meshBasicMaterial map={face} map-colorSpace={SRGBColorSpace} />
      </mesh>
      <Print
        at={[0.19, 0.23, 0.203]}
        size={[1.39, 0.38]}
        color="#100f22"
        background="#fff4d0"
        text={channel.name}
      />
      <Print
        at={[0, -0.24, 0.188]}
        size={[0.91, 0.25]}
        color={color}
        text={channel.topic.toUpperCase()}
      />
      {[-0.62, 0.62].map((x) => (
        <group key={x} position={[x, -0.245, 0.19]}>
          <mesh>
            <circleGeometry args={[0.218, 16]} />
            <meshStandardMaterial color="#616277" />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <ringGeometry args={[0.082, 0.175, 12]} />
            <meshBasicMaterial color="#fff1d2" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <circleGeometry args={[0.075, 6]} />
            <meshBasicMaterial color={ink} />
          </mesh>
        </group>
      ))}
      {[-0.85, 0.85].map((x) => (
        <Block
          key={x}
          at={[x, -0.53, 0.21]}
          size={[0.06, 0.06, 0.02]}
          color={chrome}
        />
      ))}
    </>
  );
}

function Case() {
  const top = -0.61;
  return (
    <group position={[-18, top, 10.35]}>
      <Block
        at={[0, (floor - top) / 2, 0]}
        size={[7.42, top - floor, 2.84]}
        color="#282436"
      />
      {[-0.05, -0.75, -4.47].map((y) => (
        <Block
          key={y}
          at={[0, y, 0]}
          size={[7.52, 0.12, 2.94]}
          color={chrome}
        />
      ))}
      {[-3.63, 3.63].map((x) => (
        <Block
          key={x}
          at={[x, -2.27, 1.42]}
          size={[0.18, 4.52, 0.12]}
          color={chrome}
        />
      ))}
      {[-2.65, 2.65].map((x) => (
        <group key={x} position={[x, -0.8, 1.46]}>
          <Block
            at={[0, 0, 0]}
            size={[0.63, 0.93, 0.1]}
            color={chrome}
            radius={0.08}
          />
          <Block at={[0, 0.07, 0.07]} size={[0.43, 0.57, 0.11]} color={ink} />
          <Block at={[0, 0.1, 0.13]} size={[0.32, 0.37, 0.09]} color={chrome} />
        </group>
      ))}
      <Print
        at={[0, -0.39, 1.43]}
        size={[3.64, 0.52]}
        text="CHOOSE A TAPE"
        color="#ffce88"
      />
      <Block
        at={[0, -1.89, 1.48]}
        size={[2.38, 0.29, 0.25]}
        radius={0.09}
        color={ink}
      />
    </group>
  );
}

function CamcorderHead({ lid }: { lid: RefObject<Group | null> }) {
  return (
    <group position={headAt} name="videos">
      <Block at={[0, -1.19, 0]} size={[1.37, 0.38, 1.46]} color={ink} />
      <Block
        at={[0, 0, 0]}
        size={[3.46, 2.32, 2.22]}
        radius={0.18}
        color={graphite}
      />
      <Block
        at={[-1.85, 0.48, 0]}
        size={[0.72, 0.82, 1.49]}
        color={ink}
        radius={0.16}
      />
      <Block
        at={[0, 1.68, 0]}
        size={[2.98, 0.31, 0.54]}
        color={ink}
        radius={0.09}
      />
      {[-1.22, 1.22].map((x) => (
        <Block
          key={x}
          at={[x, 1.35, 0]}
          size={[0.34, 0.62, 0.51]}
          color={ink}
        />
      ))}
      <Block
        at={[0, 0, 1.112]}
        size={[2.38, 1.78, 0.06]}
        color={ink}
        radius={0.04}
      />
      <Block at={[0, 0, 1.156]} size={[2.1, 1.5, 0.04]} color="#070817" />
      <mesh position={[1.46, 0.65, 1.115]}>
        <circleGeometry args={[0.094, 12]} />
        <meshBasicMaterial color="#ff5547" />
      </mesh>
      {[1.79, 2.01, 2.32, 2.56, 2.77].map((x, i) => (
        <mesh
          key={x}
          position={[x, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry
            args={[i === 4 ? 1.06 : 0.93, i === 4 ? 1 : 0.92, 0.26, 24]}
          />
          <meshStandardMaterial color={[ink, chrome, ink, "#cd5943", ink][i]} />
        </mesh>
      ))}
      {[0.85, 0.67, 0.39].map((r, i) => (
        <mesh
          key={r}
          position={[2.91 + i * 0.01, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <circleGeometry args={[r, 24]} />
          <meshBasicMaterial color={["#595177", "#100f24", "#303764"][i]} />
        </mesh>
      ))}
      <group position={hinge} ref={lid}>
        <Block
          at={[-1.68, 0, 0]}
          size={[3.36, 2.36, 0.2]}
          color={graphite}
          radius={0.1}
        />
        <Block
          at={[-1.68, lcdY, 0.108]}
          size={[3.16, 1.83, 0.04]}
          color={ink}
        />
        <mesh position={[-1.68, lcdY, 0.14]}>
          <planeGeometry args={[lcdWidth, lcdHeight]} />
          <meshBasicMaterial color="#0b1221" />
        </mesh>
        <Print
          at={[-1.68, 0.22, -0.11]}
          reverse
          size={[2.66, 0.52]}
          text="MiniDV"
        />
        <Print
          at={[-1.68, -0.38, -0.11]}
          reverse
          size={[2.65, 0.33]}
          text="YOUTUBE  /  SP"
          color="#ffc47d"
        />
        {[-0.86, 0.86].map((y) => (
          <Block
            key={y}
            at={[-1.68, y, -0.106]}
            size={[2.96, 0.056, 0.02]}
            color="#9991ac"
          />
        ))}
      </group>
    </group>
  );
}

export function Camcorder({
  tape,
  progress,
}: {
  tape: Tape | null;
  progress: RefObject<number>;
}) {
  const lid = useRef<Group>(null);
  const refs = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const t = progress.current;
    if (lid.current)
      lid.current.rotation.y = Math.PI * (1 - MathUtils.smoothstep(t, 0, 0.26));
    refs.current.forEach((g, i) => {
      if (!g) return;
      const { at, yaw } = cassettes[i];
      const u = tape?.index === i ? t : 0;
      const lift = MathUtils.smoothstep(u, 0.18, 0.52),
        seat = MathUtils.smoothstep(u, 0.52, 0.7);
      g.position.set(
        MathUtils.lerp(at[0], headAt[0], lift),
        MathUtils.lerp(at[1], headAt[1], lift) +
          0.43 * Math.sin(Math.PI * lift),
        MathUtils.lerp(at[2], headAt[2] + 1.9, lift) - 1.12 * seat,
      );
      g.rotation.set(-0.1 * (1 - lift), yaw * (1 - lift), 0);
    });
  });
  return (
    <>
      <Case />
      <CamcorderHead lid={lid} />
      <pointLight
        position={[-18, 4.7, 14]}
        intensity={56}
        color="#ffcf96"
        distance={12}
      />
      {cassettes.map((_, i) => (
        <group
          key={i}
          name={"tape-" + i}
          ref={(g) => {
            refs.current[i] = g;
          }}
        >
          <Cassette index={i} />
        </group>
      ))}
    </>
  );
}

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  type MeshBasicMaterial,
  type InstancedMesh,
  Matrix4,
  Color,
} from "three";
import { art, Block } from "./shapes";
import { mixerSize } from "./placement";
import { strips, switches, switchZ, faderZ, readout } from "./mix-layout";
import type { Mix } from "./spectrum";

const lights = ["#41ffbe", "#57ff98", "#d3ff67", "#ffac39", "#ff4d31"].map(
  (c) => new Color(c),
);
const unlit = new Color("#142435");
export function showLevels(leds: InstancedMesh, levels: Float32Array) {
  if (!leds.instanceColor) return;
  for (let i = 0; i < 30; i++) {
    const level = levels[Math.floor(i / 5)];
    leds.setColorAt(i, level * 5 > (i % 5) + 0.35 ? lights[i % 5] : unlit);
  }
  leds.instanceColor.needsUpdate = true;
}

function faceplate() {
  return art(1140, 836, (c) => {
    c.translate(570, 418);
    const paint = c.createLinearGradient(0, -418, 0, 418);
    paint.addColorStop(0, "#3f4058");
    paint.addColorStop(1, "#242639");
    c.fillStyle = paint;
    c.fillRect(-570, -418, 1140, 836);
    c.fillStyle = "#1c1d2c";
    c.fillRect(-542, -218, 1084, 4);
    c.fillStyle = "#626077";
    c.fillRect(-542, -214, 1084, 2);
    c.textAlign = "center";
    c.font = "italic 900 53px sans-serif";
    c.fillStyle = "#fff4d8";
    c.fillText("EUTONIX", -379, -286);
    c.font = "bold 23px monospace";
    c.fillStyle = "#b0b7d1";
    c.fillText("MX-04   /   FX", -379, -250);
    c.fillStyle = "#131728";
    c.fillRect(-200, -372, 265, 145);
    for (const { x, accent, label } of strips) {
      c.save();
      c.translate(x * 400, 0);
      c.fillStyle = "#171a2a";
      c.fillRect(-113, -202, 226, 472);
      c.fillStyle = "#090f1b";
      c.fillRect(-13, -95, 26, 327);
      for (let i = 0; i <= 10; i++) {
        c.fillStyle = i % 5 ? "#686c85" : "#ccd1dc";
        const len = i % 5 ? 21 : 36;
        c.fillRect(-70, -93 + i * 26.8, len, 4);
        c.fillRect(70 - len, -93 + i * 26.8, len, 4);
      }
      c.fillStyle = accent;
      c.fillRect(-89, 305, 178, 7);
      c.fillStyle = "#fff6e6";
      c.font = "bold 38px sans-serif";
      c.fillText(label.toUpperCase(), 0, 363);
      c.restore();
    }
    for (const x of [-539, 539])
      for (const y of [-386, 386]) {
        c.fillStyle = "#151929";
        c.beginPath();
        c.arc(x, y, 12, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#87899d";
        c.fillRect(x - 7, y - 2, 14, 4);
      }
  });
}

function Key({ label, active }: { label: string; active: boolean }) {
  const map = useMemo(
    () =>
      art(190, 108, (c) => {
        c.fillStyle =
          label === "RAVE" ? (active ? "#6dffeb" : "#ff91c2") : "#d9d8ca";
        c.fillRect(0, 0, 190, 108);
        c.fillStyle = "#211b35";
        c.textAlign = "center";
        c.font = "bold 42px monospace";
        c.fillText(label, 95, 68);
      }),
    [label, active],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[0, active ? 0.18 : 0.21, 0]}>
      <Block
        at={[0, 0, 0]}
        size={[0.47, 0.105, 0.28]}
        color="#161526"
        radius={0.028}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.054, 0]}>
        <planeGeometry args={[0.435, 0.245]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Repaint only the narrow LCD strip while a fader is moving.
function Display({ mix }: { mix: Mix }) {
  const lcd = useRef<MeshBasicMaterial>(null);
  const map = useMemo(() => art(1080, 54, () => {}), []);
  useEffect(() => () => map.dispose(), [map]);
  useLayoutEffect(() => {
    const c = map.image.getContext("2d")!;
    c.clearRect(0, 0, 1080, 54);
    c.textAlign = "center";
    c.font = "bold 39px monospace";
    for (const { id, x, accent } of strips) {
      c.fillStyle = accent;
      c.fillText(readout(id, mix[id]), 540 + x * 400, 41, 210);
    }
    if (lcd.current?.map) lcd.current.map.needsUpdate = true;
  }, [map, mix]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.157, -0.435]}>
      <planeGeometry args={[2.7, 0.135]} />
      <meshBasicMaterial
        ref={lcd}
        map={map}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export function MixPanel({
  meters,
  mix,
  rave,
}: {
  meters: React.RefObject<InstancedMesh | null>;
  mix: Mix;
  rave: boolean;
}) {
  const map = useMemo(() => faceplate(), []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <>
      <Block
        at={[0, -0.05, 0]}
        size={mixerSize}
        color="#292837"
        radius={0.055}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.152, 0]}>
        <planeGeometry args={[mixerSize[0], mixerSize[2]]} />
        <meshBasicMaterial map={map} />
      </mesh>
      <Display mix={mix} />
      <instancedMesh
        ref={meters}
        args={[undefined, undefined, 30]}
        onUpdate={(mesh: InstancedMesh) => {
          const mat = new Matrix4();
          for (let i = 0; i < 30; i++) {
            mesh.setMatrixAt(
              i,
              mat.makeTranslation(
                -0.418 + Math.floor(i / 5) * 0.1,
                0.16,
                -0.62 - (i % 5) * 0.065,
              ),
            );
            mesh.setColorAt(i, unlit);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }}
      >
        <boxGeometry args={[0.077, 0.012, 0.046]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {strips.map(({ id, x, accent }) => (
        <group
          key={id}
          name={"mix-" + id}
          position={[x, 0.219, faderZ(mix[id])]}
        >
          <Block
            at={[0, 0, 0]}
            size={[0.465, 0.123, 0.203]}
            color="#29293b"
            radius={0.026}
          />
          <Block
            at={[0, 0.063, 0]}
            size={[0.439, 0.032, 0.171]}
            color="#edebdc"
            radius={0.012}
          />
          <mesh position={[0, 0.082, 0]}>
            <boxGeometry args={[0.431, 0.009, 0.037]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>
      ))}
      {switches.map(({ id, x }) => (
        <group key={id} name={"mix-" + id} position={[x, 0, switchZ]}>
          <Key label={id.toUpperCase()} active={id === "rave" && rave} />
        </group>
      ))}
    </>
  );
}

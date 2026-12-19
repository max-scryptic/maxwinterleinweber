import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Group, MathUtils, TextureLoader } from "three";
import portrait from "@/assets/max.png";
import { art, Block } from "./shapes";
import type { Layout } from "./placement";
import { notePose, noteTilt, paperWidth } from "./views";

function sheet() {
  return art(800, 960, (c) => {
    const paper = c.createLinearGradient(0, 0, 800, 960);
    paper.addColorStop(0, "#fff8e3");
    paper.addColorStop(0.54, "#ffefd0");
    paper.addColorStop(1, "#ecd4ab");
    c.fillStyle = paper;
    c.fillRect(0, 0, 800, 960);
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = i % 2 ? "#69301c10" : "#ffffff50";
      c.fillRect((i * 187) % 799, (i * i * 31) % 959, 2, 2);
    }
    c.fillStyle = "#b55a4d70";
    c.fillRect(62, 0, 2, 960);
    c.fillStyle = "#3d72ab58";
    for (let y = 527; y < 815; y += 74) c.fillRect(0, y, 800, 2);
    c.fillStyle = "#335289";
    c.font = "italic 65px Georgia,serif";
    c.fillText("Hey, I’m", 100, 172);
    c.fillStyle = "#262237";
    c.font = "bold 164px Georgia,serif";
    c.fillText("Max", 90, 339);
    c.font = "bold 77px Georgia,serif";
    c.fillText("Winter-Leinweber", 98, 448, 662);
    c.strokeStyle = "#c55939";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(95, 477);
    c.quadraticCurveTo(380, 454, 736, 467);
    c.stroke();
    c.font = "500 48px Arial,sans-serif";
    [
      "Indie hacker, former",
      "electronic music producer,",
      "occasional YouTuber.",
    ].forEach((line, i) => c.fillText(line, 98, 590 + i * 74, 665));
    c.strokeStyle = "#917a60";
    c.lineWidth = 2;
    c.setLineDash([11, 9]);
    c.beginPath();
    c.moveTo(0, 815);
    c.lineTo(800, 815);
    for (const x of [315, 475]) {
      c.moveTo(x, 815);
      c.lineTo(x, 960);
    }
    c.stroke();
    c.fillStyle = "#244982";
    c.font = "bold 41px monospace";
    c.textAlign = "center";
    for (const [label, x] of [
      ["LinkedIn ↗", 164],
      ["X ↗", 395],
      ["Instagram ↗", 631],
    ] as const)
      c.fillText(label, x, 905);
  });
}

function snapshot(photo: HTMLImageElement) {
  return art(320, 390, (c) => {
    c.fillStyle = "#fffcf0";
    c.fillRect(0, 0, 320, 390);
    c.fillStyle = "#88a3be";
    c.fillRect(15, 15, 290, 290);
    c.drawImage(photo, 15, 15, 290, 290);
    c.fillStyle = "#234881";
    c.font = "bold 32px monospace";
    c.textAlign = "center";
    c.fillText("View scans ↗", 160, 358);
  });
}

// The sheet hangs from the left drawer, then lifts clear of the desk before
// turning towards the reader. Its printed controls use the same final pose.
export function Paper({
  layout,
  reading,
}: {
  layout: Layout;
  reading: boolean;
}) {
  const face = useLoader(TextureLoader, portrait.src);
  const map = useMemo(() => sheet(), []);
  const print = useMemo(() => snapshot(face.image as HTMLImageElement), [face]);
  useEffect(
    () => () => {
      map.dispose();
      print.dispose();
    },
    [map, print],
  );
  const group = useRef<Group>(null);
  const time = useRef(0);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const from = notePose(layout, false),
    to = notePose(layout, true);
  useFrame(({ invalidate }, delta) => {
    const note = group.current;
    if (!note) return;
    const instant = reduced.matches;
    const t = (time.current = instant
      ? Number(reading)
      : MathUtils.clamp(
          time.current + (Math.min(0.09, delta) * (reading ? 1 : -1)) / 0.84,
          0,
          1,
        ));
    const lift = MathUtils.smoothstep(t, 0.1, 1),
      forward = MathUtils.smoothstep(t, 0, 0.7);
    note.position.set(
      MathUtils.lerp(from[0], to[0], lift),
      MathUtils.lerp(from[1], to[1], lift),
      MathUtils.lerp(from[2], to[2], forward),
    );
    note.scale.setScalar(
      MathUtils.lerp(2.15, paperWidth, MathUtils.smoothstep(t, 0.26, 1)),
    );
    note.rotation.set(
      -0.21 * Math.sin(t * Math.PI),
      0.34 * Math.sin(t * Math.PI),
      MathUtils.lerp(0.085, -noteTilt, lift),
    );
    if (t > 0 && t < 1) invalidate();
  });
  return (
    <group ref={group} name="note">
      <Block at={[0, 0, -0.015]} size={[1, 1.2, 0.024]} color="#ae8762" />
      <mesh>
        <planeGeometry args={[1, 1.2]} />
        <meshBasicMaterial map={map} />
      </mesh>
      <group position={[0.302, 0.351, 0.029]} rotation={[0, 0, -0.103]}>
        <Block
          at={[0, 0, -0.014]}
          size={[0.365, 0.445, 0.016]}
          color="#ac936f"
        />
        <mesh>
          <planeGeometry args={[0.365, 0.445]} />
          <meshBasicMaterial map={print} />
        </mesh>
        <mesh position={[-0.015, 0.212, 0.012]} rotation={[0, 0, 0.19]}>
          <planeGeometry args={[0.224, 0.069]} />
          <meshBasicMaterial color="#f2c577" transparent opacity={0.79} />
        </mesh>
      </group>
      <group position={[-0.27, 0.59, 0.026]}>
        <Block at={[0, 0, 0]} size={[0.235, 0.095, 0.047]} color="#2b2530" />
        <Block
          at={[0, 0.042, 0.023]}
          size={[0.24, 0.018, 0.017]}
          color="#b48b52"
        />
        {[-1, 1].map((d) => (
          <mesh
            key={d}
            position={[d * 0.051, 0.083, 0.011]}
            rotation={[0, 0, d * 0.22]}
          >
            <boxGeometry args={[0.011, 0.12, 0.011]} />
            <meshBasicMaterial color="#eab879" />
          </mesh>
        ))}
        <Block
          at={[0, 0.14, 0.013]}
          size={[0.087, 0.013, 0.012]}
          color="#efbd87"
        />
      </group>
    </group>
  );
}

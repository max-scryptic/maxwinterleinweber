import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { Group, MathUtils, SRGBColorSpace, TextureLoader } from "three";
import type { Track } from "@/lib/music";
import { discPosition, type Layout } from "./placement";

function Label({ cover }: { cover: string }) {
  const image = useLoader(TextureLoader, cover);
  return (
    <mesh position={[0, 0, 0.031]}>
      <ringGeometry args={[0.174, 0.59, 40]} />
      <meshBasicMaterial map={image} map-colorSpace={SRGBColorSpace} />
    </mesh>
  );
}

function Disc({ cover }: { cover: string | null }) {
  return (
    <>
      <mesh position={[0, 0, -0.025]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.82, 0.82, 0.05, 40, 1, true]} />
        <meshStandardMaterial color="#7186b7" />
      </mesh>
      <mesh castShadow>
        <ringGeometry args={[0.09, 0.82, 40]} />
        <meshStandardMaterial color="#e2f2ff" />
      </mesh>
      {/* Interference colours on the unprinted silver edge. */}
      {["#a6cdff", "#fffdd7", "#a8ffdf", "#dda6ff"].map((color, i) => (
        <mesh key={color} position={[0, 0, 0.014]}>
          <ringGeometry args={[0.6, 0.81, 12, 1, (i * Math.PI) / 2, 0.73]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.02]}>
        <ringGeometry args={[0.15, 0.61, 40]} />
        <meshBasicMaterial color="#36304d" />
      </mesh>
      {cover && (
        <Suspense fallback={null}>
          <Label cover={cover} />
        </Suspense>
      )}
    </>
  );
}

// One drive. If the listener changes tracks mid-flight, reverse the old
// disc first so two discs can never enter the same slot together.
export function Discs({
  layout,
  tracks,
  loaded,
  reduced,
}: {
  layout: Layout;
  tracks: Track[];
  loaded: number | null;
  reduced: MediaQueryList;
}) {
  const groups = useRef<(Group | null)[]>([]);
  const active = useRef<number | null>(null);
  const progress = useRef(0);
  useFrame(({ invalidate }, delta) => {
    if (reduced.matches) {
      active.current = loaded;
      progress.current = loaded === null ? 0 : 1;
    }
    if (!progress.current) active.current = loaded;
    const direction = active.current === loaded && loaded !== null ? 1 : -1;
    const t = (progress.current = MathUtils.clamp(
      progress.current + (direction * Math.min(0.065, delta)) / 1.14,
      0,
      1,
    ));
    const approach = MathUtils.smoothstep(t, 0, 0.69);
    const insert = MathUtils.smoothstep(t, 0.69, 1);
    const [x, y, z] = layout.drive;
    groups.current.forEach((group, i) => {
      if (!group) return;
      const [sx, sy, sz] = discPosition(layout, i);
      const moving = active.current === i;
      const flight = moving ? approach : 0;
      const arc = Math.sin(flight * Math.PI);
      group.position.set(
        MathUtils.lerp(sx, x, flight),
        MathUtils.lerp(sy, y, flight) + arc * 1.85,
        MathUtils.lerp(sz, z + 0.87, flight) - (moving ? 1.78 * insert : 0),
      );
      group.rotation.set(-Math.PI / 2 + 0.83 * arc, 0, i * 1.7 + flight * 2.4);
    });
    if (active.current !== loaded || (loaded !== null && t < 1)) invalidate();
  });
  return tracks.map((track, i) => (
    <group
      key={track.src}
      name={`disc-${i}`}
      ref={(group) => {
        groups.current[i] = group;
      }}
    >
      <Disc cover={track.cover} />
    </group>
  ));
}

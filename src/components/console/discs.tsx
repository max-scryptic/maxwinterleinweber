import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, useRef } from "react";
import { Group, MathUtils, SRGBColorSpace, TextureLoader } from "three";
import type { Track } from "@/lib/music";
import { discPosition, type Layout } from "./placement";
import type { StudioSound } from "./studio-sound";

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

// The last 160 ms are spent fully inside the drive. Running the same
// timeline backwards gives the player a silent beat before ejection.
const travel = 1.14;
const end = travel + 0.16;
// The disc meets the slot here and the motor takes over from the hand.
const slot = travel * 0.72;

// One drive. If the listener changes tracks mid-flight, reverse the old
// disc first so two discs can never enter the same slot together.
export function Discs({
  layout,
  tracks,
  loaded,
  onReady,
  reduced,
  fx,
}: {
  layout: Layout;
  tracks: Track[];
  loaded: number | null;
  onReady: (index: number | null) => void;
  reduced: MediaQueryList;
  fx: StudioSound;
}) {
  const groups = useRef<(Group | null)[]>([]);
  const active = useRef<number | null>(null);
  const elapsed = useRef(0);
  useFrame(({ invalidate }, delta) => {
    const previous = elapsed.current;
    if (previous === 0) active.current = loaded;
    const inserting = active.current === loaded && loaded !== null;
    const dt = Math.min(0.065, delta);
    let time = MathUtils.clamp(previous + (inserting ? dt : -dt), 0, end);
    // Skip only the motion, preserving the short pause in the drive.
    if (reduced.matches && time < travel) time = inserting ? travel : 0;
    elapsed.current = time;
    // Sound follows the disc rather than a clock, so it stays in step when
    // the listener changes their mind halfway or the frame rate drops.
    if (previous < travel && time >= travel) fx.play("disc-seat");
    else if (previous < slot && time >= slot) fx.play("disc-in");
    else if (previous > 0 && time === 0) fx.play("disc-down");
    else if (previous === end && time < end) fx.play("disc-out");
    const t = Math.min(time / travel, 1);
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
    if (time === end && previous < end) onReady(active.current);
    if (time < end && previous === end) onReady(null);
    if (active.current !== loaded || (inserting && time < end)) invalidate();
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

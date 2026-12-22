import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import type { Sip } from "./coffee";
import type { Point } from "./placement";

const china = "#f0cf9b";
const puffs = Array.from({ length: 7 }, (_, i) => i);
const middle = 0.53;

function Steam({ still }: { still: MediaQueryList }) {
  const wisps = useRef<(Mesh | null)[]>([]);
  const clock = useRef(0);
  useFrame((_, delta) => {
    if (!still.matches) clock.current += Math.min(delta, 0.2);
    wisps.current.forEach((wisp, i) => {
      if (!wisp) return;
      // Each puff climbs, drifts and thins out before starting again.
      const life = (clock.current * 0.24 + i / puffs.length) % 1;
      const drift = Math.sin(life * 7 + i * 2.1) * (0.06 + 0.17 * life);
      wisp.position.set(drift, 0.62 + life * 1.75, 0.05 * Math.sin(i * 4));
      wisp.scale.setScalar(0.1 + 0.15 * life);
      (wisp.material as MeshBasicMaterial).opacity =
        0.5 * Math.min(1, life * 6) * (1 - life) ** 1.3;
    });
  });
  return puffs.map((i) => (
    <mesh
      key={i}
      ref={(mesh) => {
        wisps.current[i] = mesh;
      }}
    >
      <boxGeometry />
      <meshBasicMaterial color="#fff3e2" transparent depthWrite={false} />
    </mesh>
  ));
}

export function Mug({ at: [x, y, z], sip }: { at: Point; sip: Sip }) {
  const mug = useRef<Group>(null);
  const tilt = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const still = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  useEffect(() => sip.onStart(invalidate), [sip, invalidate]);
  useFrame(() => {
    if (!mug.current || !tilt.current) return;
    const { carry, tip } = sip.pose;
    const { hand } = sip;
    // He holds the handle in his right hand, so the cup is towards his left.
    const reach = 0.46 * carry;
    const mix = (from: number, to: number) => from + (to - from) * carry;
    mug.current.position.set(
      mix(x, hand.x + reach * Math.cos(hand.yaw)),
      mix(y + middle, hand.y) + 2.4 * Math.sin(carry * Math.PI),
      mix(z, hand.z - reach * Math.sin(hand.yaw)),
    );
    mug.current.scale.setScalar(mix(1, 0.7));
    mug.current.rotation.y = hand.yaw * carry;
    tilt.current.rotation.x = -0.62 * tip;
    if (sip.active) invalidate();
  });
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[x - 0.27, y + 0.014, z + 0.25]}
      >
        <ringGeometry args={[0.46, 0.51, 26]} />
        <meshStandardMaterial color="#68383a" />
      </mesh>
      <group ref={mug} position={[x, y + middle, z]}>
        {/* The glow outlines everything under this name, so not the steam. */}
        <group ref={tilt} name="mug">
          <mesh castShadow>
            <cylinderGeometry args={[0.47, 0.39, 1.06, 16]} />
            <meshStandardMaterial color={china} />
          </mesh>
          <mesh position={[0, middle, 0]}>
            <cylinderGeometry args={[0.39, 0.4, 0.02, 16]} />
            <meshStandardMaterial color="#311a2d" />
          </mesh>
          <mesh position={[0.48, 0.01, 0]}>
            <torusGeometry args={[0.28, 0.076, 6, 18]} />
            <meshStandardMaterial color={china} />
          </mesh>
        </group>
        <Steam still={still} />
      </group>
    </>
  );
}

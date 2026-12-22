import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, CatmullRomCurve3, Group, Vector3 } from "three";
import { Contact } from "./surfaces";
import { television, tvSeat } from "./views";
import type { Walker } from "./walking";

// Bulging upper and lower panels meet at the piping. Pull the cloth down
// around the four tuft buttons and pinch the fabric near the corners.
function fabric(x: number, y: number, z: number) {
  const a = x * x,
    b = z * z;
  const d = (Math.abs(x) - 0.43) ** 2 + (Math.abs(z) - 0.43) ** 2;
  const fullness = (1 - a) * (1 - b);
  const height =
    0.5 + y * (0.245 + 0.255 * fullness - 0.124 * Math.exp(-d * 68));
  const edge = 1 - 0.085 * y * y;
  return new Vector3(
    2.79 * x * edge * (1 - 0.105 * b * b),
    height,
    2.6 * z * edge * (1 - 0.105 * a * a),
  );
}

export function Cushion({ walker }: { walker: Walker | null }) {
  const cushion = useRef<Group>(null);
  const cloth = useMemo(() => {
    const geometry = new BoxGeometry(2, 2, 2, 36, 8, 36);
    const p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const q = fabric(p.getX(i), p.getY(i), p.getZ(i));
      p.setXYZ(i, q.x, q.y, q.z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => cloth.dispose(), [cloth]);
  const trim = useMemo(() => {
    const rim: Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 24; j++) {
        const t = (2 * j) / 24 - 1;
        rim.push(fabric([t, 1, -t, -1][i], 0, [-1, t, 1, -t][i]));
      }
    }
    return new CatmullRomCurve3(rim, true);
  }, []);
  useFrame(() => {
    if (!cushion.current) return;
    const pressure = walker?.cushionPressure ?? 0;
    cushion.current.scale.set(
      1 + pressure * 0.045,
      walker?.cushionHeight ?? 0.98,
      1 + pressure * 0.045,
    );
  });
  return (
    <group position={tvSeat} rotation={[0, television.yaw + 0.09, 0]}>
      <Contact width={8} depth={7} />
      <group ref={cushion}>
        <mesh geometry={cloth} castShadow receiveShadow>
          <meshStandardMaterial color="#cc6142" roughness={1} />
        </mesh>
        <mesh>
          <tubeGeometry args={[trim, 128, 0.047, 6, true]} />
          <meshStandardMaterial color="#ffb666" />
        </mesh>
        {[-0.43, 0.43].flatMap((x) =>
          [-0.43, 0.43].map((z) => (
            <mesh key={x + "," + z} position={fabric(x, 1, z)}>
              <cylinderGeometry args={[0.105, 0.102, 0.058, 12]} />
              <meshStandardMaterial color="#872f32" />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

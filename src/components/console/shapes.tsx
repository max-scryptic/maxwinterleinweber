import { extend } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const Rounded = extend(RoundedBoxGeometry);
type XYZ = [number, number, number];
export function Block({
  at,
  size,
  color = "#e4ddcb",
  radius = 0,
}: {
  at: XYZ;
  size: XYZ;
  color?: string;
  radius?: number;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      {radius < 0.025 ? (
        <boxGeometry args={size} />
      ) : (
        <Rounded args={[...size, 1, radius]} />
      )}
      <meshStandardMaterial color={color} roughness={0.74} />
    </mesh>
  );
}

// The luminous rim and translucent wash share the object's local axes, so
// the highlight follows its silhouette even on the tilted desk and shelf.
export function Highlight({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group position={[0, 0, depth / 2 + 0.018]}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color="#168aff"
          transparent
          opacity={0.36}
          depthWrite={false}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[(side * width) / 2, 0, 0]}>
            <boxGeometry args={[0.075, height + 0.075, 0.07]} />
            <meshBasicMaterial color="#57cbff" />
          </mesh>
          <mesh position={[0, (side * height) / 2, 0]}>
            <boxGeometry args={[width, 0.075, 0.07]} />
            <meshBasicMaterial color="#57cbff" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

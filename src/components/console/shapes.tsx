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

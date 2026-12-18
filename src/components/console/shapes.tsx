import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";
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

export function art(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  return texture;
}

export function Plant() {
  return (
    <>
      <mesh castShadow position={[0, 0.54, 0]}>
        <cylinderGeometry args={[0.72, 0.55, 1.08, 10]} />
        <meshStandardMaterial color="#e7c495" />
      </mesh>
      <mesh castShadow position={[0, 1.04, 0]}>
        <cylinderGeometry args={[0.78, 0.78, 0.23, 10]} />
        <meshStandardMaterial color="#f4d7a5" />
      </mesh>
      <mesh position={[0, 1.16, 0]}>
        <cylinderGeometry args={[0.68, 0.68, 0.02, 10]} />
        <meshStandardMaterial color="#402439" />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <group
          key={i}
          position={[0, 1.16, 0]}
          rotation={[0, i * 2.4 + 0.83, 0]}
          scale={0.69 + (i % 4) * 0.15}
        >
          <group rotation={[0.29 + (i % 3) * 0.39, 0, 0]}>
            <mesh
              position={[0, 0.94, 0]}
              castShadow
              scale={[0.31, 1.18, 0.155]}
            >
              <octahedronGeometry />
              <meshStandardMaterial
                color={["#77ae60", "#408868", "#296e57", "#62994d"][i % 4]}
                flatShading
              />
            </mesh>
            <Block
              at={[0, 0.36, 0]}
              size={[0.06, 0.78, 0.06]}
              color="#408562"
            />
          </group>
        </group>
      ))}
    </>
  );
}

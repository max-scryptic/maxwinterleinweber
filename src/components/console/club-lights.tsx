import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  Group,
  MeshBasicMaterial,
  BufferGeometry,
  ShaderMaterial,
  PointLight,
  Vector3,
} from "three";
import type { StudioState } from "./studio";
import { back, floor } from "./views";

const violet = new Color("#8462ff"),
  blue = new Color("#299eff"),
  pink = new Color("#ff368f"),
  mint = new Color("#3dffe5");
const down = new Vector3(0, -1, 0);
const beams = [
  [-13, -16, 16, pink],
  [-10, 1, 18, blue],
  [14, 6, 19, violet],
  [17, 23, 15, mint],
] as const;

// Fade the light towards the edges of the shaft and its pool on the floor.
const vertexShader = `varying vec2 vUv;
varying float facing;
void main(){
  vUv=uv;
  facing=normalize(normalMatrix*normal).z;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `varying vec2 vUv;
varying float facing;
uniform vec3 tint;
uniform float level;
uniform bool pool;
void main(){
 float r=length(vUv*2.-1.);
 float edge=smoothstep(0.05,1.,facing);
 float strength=pool ? pow(max(0.,1.-r*r),3.)
    : edge*edge*pow(.22+.78*vUv.y,1.8)*smoothstep(0.,.24,vUv.y);
 gl_FragColor=vec4(tint,level*strength);
 #include <colorspace_fragment>
}`;
function Beam({
  index,
  amount,
  clock,
  bass,
}: {
  index: number;
  amount: React.RefObject<number>;
  clock: React.RefObject<number>;
  bass: React.RefObject<number>;
}) {
  const shaft = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null),
    pool = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const head = useRef<Group>(null);
  const lens = useRef<MeshBasicMaterial>(null);
  const [x, tx, tz, color] = beams[index];
  const origin = useMemo(() => new Vector3(x, 15.25, back + 1.15), [x]);
  const direction = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({ level: { value: 0 }, tint: { value: color } }),
    [color],
  );
  const materials = useMemo(
    () =>
      [false, true].map((isPool) => ({ ...uniforms, pool: { value: isPool } })),
    [uniforms],
  );
  useFrame(({ camera, size }) => {
    const beam = shaft.current,
      spot = pool.current;
    if (!beam || !spot) return;
    // Keep the hardware legible as the camera moves into a close-up.
    const wide =
      1 -
      MathUtils.smoothstep(
        camera.zoom / Math.min(size.width, size.height),
        0.052,
        0.12,
      );
    beam.visible = spot.visible = amount.current * wide > 0;
    if (lens.current)
      lens.current.color
        .copy(color)
        .multiplyScalar(0.018 + amount.current * 1.6);
    const phase = clock.current + index * 2.3;
    spot.position.set(
      tx + Math.sin(phase) * 5.3,
      floor + 0.055,
      tz + 3.7 * Math.cos(phase * 0.83),
    );
    direction.subVectors(spot.position, origin);
    beam.scale.y = direction.length();
    beam.position.lerpVectors(origin, spot.position, 0.5);
    beam.quaternion.setFromUnitVectors(down, direction.normalize());
    head.current?.quaternion.copy(beam.quaternion);
    const level = wide * amount.current * (0.27 + 0.16 * bass.current);
    beam.material.uniforms.level.value = level;
    spot.material.uniforms.level.value = level;
  });
  const props = {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader,
    fragmentShader,
  };
  return (
    <>
      <mesh position={[x, origin.y, back + 0.55]}>
        <boxGeometry args={[0.29, 0.3, 1.12]} />
        <meshStandardMaterial color="#242137" />
      </mesh>
      <group ref={head} position={origin}>
        <mesh>
          <cylinderGeometry args={[0.43, 0.47, 0.97, 12]} />
          <meshStandardMaterial color="#262336" />
        </mesh>
        <mesh position={[0, -0.49, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.04, 12]} />
          <meshBasicMaterial ref={lens} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={shaft}>
        <cylinderGeometry args={[0.16, 3.85, 1, 32, 1, true]} />
        <shaderMaterial {...props} uniforms={materials[0]} />
      </mesh>
      <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 11]} />
        <shaderMaterial {...props} uniforms={materials[1]} />
      </mesh>
    </>
  );
}

// Reuse the room's lights. Smooth bass energy and slow sweeps keep even
// rapid drum breaks free of hard cuts or full-screen flashes.
export function ClubLights({
  studio,
  reduced,
}: {
  studio: StudioState;
  reduced: MediaQueryList;
}) {
  const hemi = useRef<HemisphereLight>(null),
    key = useRef<DirectionalLight>(null);
  const fill = useRef<PointLight>(null),
    left = useRef<PointLight>(null),
    right = useRef<PointLight>(null);
  const amount = useRef(0),
    clock = useRef(0),
    bass = useRef(0);
  const { night, rave, spectrum } = studio;
  const palette = useMemo(
    () => ({
      sky: new Color(night ? "#7897ff" : "#afccff"),
      sun: new Color(night ? "#92baff" : "#ffba84"),
      tv: new Color(night ? "#adc5ff" : "#ffc593"),
      desk: new Color(night ? "#818aff" : "#ff9569"),
      piano: new Color("#ff9e59"),
    }),
    [night],
  );
  useFrame(({ invalidate }, delta) => {
    const dt = Math.min(delta, 0.1);
    const target = Number(rave);
    const k = (amount.current = reduced.matches
      ? target
      : MathUtils.damp(amount.current, target, 4.5, dt));
    if (Math.abs(k - target) > 0.002) invalidate();
    else amount.current = target;
    if (k && !reduced.matches) clock.current += dt * 0.76;
    const energy = (bass.current = reduced.matches
      ? 0
      : MathUtils.damp(
          bass.current,
          Math.max(spectrum.levels[0], spectrum.levels[1]),
          5,
          dt,
        ));
    const pulse = 1 + 0.5 * energy;
    function tint(
      light: PointLight | HemisphereLight | DirectionalLight | null,
      base: Color,
      color: Color,
      start: number,
      end: number,
    ) {
      if (!light) return;
      light.color.copy(base).lerp(color, k);
      light.intensity = MathUtils.lerp(start, end, k);
    }
    tint(hemi.current, palette.sky, violet, night ? 1 : 1.46, 0.52);
    tint(key.current, palette.sun, blue, night ? 1.2 : 2.48, 0.62);
    tint(fill.current, palette.tv, mint, 56, 180 * pulse);
    tint(left.current, palette.desk, pink, 124, 320 * pulse);
    tint(right.current, palette.piano, violet, 96, 420 * pulse);
    if (right.current)
      right.current.position.z = 1 + k * (5 + 4 * Math.sin(clock.current));
    if (left.current)
      left.current.position.x = -10 + k * (5 + 4 * Math.cos(clock.current));
  }, -0.5);
  return (
    <>
      <hemisphereLight ref={hemi} groundColor="#8a668a" />
      <directionalLight
        ref={key}
        position={[-14, 23, 6]}
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-far={80}
        shadow-bias={-0.00046}
        shadow-normalBias={0.045}
      />
      <pointLight
        position={[-0.8, 2.71, 1.28]}
        color="#66eaff"
        intensity={night ? 13 : 7}
        distance={6}
      />
      <pointLight ref={fill} position={[-13, 6, 16]} distance={17} />
      <pointLight ref={left} position={[-10, 7, 1]} distance={24} />
      <pointLight ref={right} position={[14, 7, 1]} distance={20} />
      {beams.map((_, i) => (
        <Beam key={i} index={i} amount={amount} clock={clock} bass={bass} />
      ))}
    </>
  );
}

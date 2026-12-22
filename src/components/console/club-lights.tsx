import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BackSide,
  SpotLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  Group,
  MeshBasicMaterial,
  BufferGeometry,
  ShaderMaterial,
  PointLight,
  Vector3,
} from "three";
import { overcast } from "./sky";
import type { StudioState } from "./studio";
import { back, floor } from "./views";

const violet = new Color("#8462ff"),
  blue = new Color("#299eff"),
  pink = new Color("#ff368f"),
  mint = new Color("#3dffe5");
const down = new Vector3(0, -1, 0);
const beams = [
  [-13, -11, 23, pink],
  [-10, -4, 17, blue],
  [14, 6, 19, violet],
  [17, 23, 15, mint],
] as const;

// Only the haze is drawn as geometry. Draw its rear face so people and
// objects in the beam can obscure it. The spotlight lights the surfaces.
const beamAngle = 0.15;
const vertexShader = `varying vec2 vUv;
varying float facing;
uniform mat4 shadowProjection;
varying vec4 lightSpace;
void main(){
  lightSpace=shadowProjection*modelMatrix*vec4(position,1.);
  vUv=uv;
  facing=normalize(normalMatrix*normal).z;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `varying vec2 vUv;
varying float facing;
uniform vec3 tint;
uniform float level;
uniform sampler2D shadowDepth;
varying vec4 lightSpace;
void main(){
 float edge=smoothstep(0.05,1.,-facing);
 float strength=edge*edge*pow(.22+.78*vUv.y,1.8)*smoothstep(0.,.24,vUv.y);
 // Sample across the cone so an actor, chair or lid can block the haze
 // beyond it as well as the direct light on the floor.
 vec3 projected=lightSpace.xyz/lightSpace.w;
 float lit=0.;
 for(int i=0;i<5;i++){
   vec2 uv=mix(vec2(.5),projected.xy,(float(i)+.5)*.2);
   lit+=.2*step(projected.z-.0001,texture2D(shadowDepth,uv).r);
 }
 gl_FragColor=vec4(tint,level*strength*lit);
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
    light = useRef<SpotLight>(null);
  const bounce = useRef<PointLight>(null);
  const head = useRef<Group>(null);
  const lens = useRef<MeshBasicMaterial>(null);
  const [x, tx, tz, color] = beams[index];
  const origin = useMemo(() => new Vector3(x, 15.25, back + 1.15), [x]);
  const direction = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({
      level: { value: 0 },
      tint: { value: color },
      shadowProjection: { value: new Matrix4() },
      shadowDepth: { value: null },
    }),
    [color],
  );
  useFrame(({ camera, size }) => {
    const beam = shaft.current,
      spot = light.current;
    if (!beam || !spot) return;
    spot.visible = amount.current > 0;
    // Keep the hardware legible as the camera moves into a close-up.
    const wide =
      1 -
      MathUtils.smoothstep(
        camera.zoom / Math.min(size.width, size.height),
        0.052,
        0.12,
      );
    beam.visible = spot.visible && wide > 0;
    if (lens.current)
      lens.current.color
        .copy(color)
        .multiplyScalar(0.018 + amount.current * 1.6);
    const phase = clock.current + index * 2.3;
    spot.target.position.set(
      tx + Math.sin(phase) * 7.2,
      floor,
      tz + 5.8 * Math.cos(phase * 0.83),
    );
    // The target lives outside the scene graph. Update it before Three
    // computes the cone and its shadow camera for this frame.
    spot.target.updateMatrixWorld();
    direction.subVectors(spot.target.position, origin);
    const length = direction.length();
    const radius = length * Math.tan(beamAngle);
    beam.scale.set(radius, length, radius);
    beam.position.lerpVectors(origin, spot.target.position, 0.5);
    beam.quaternion.setFromUnitVectors(down, direction.normalize());
    head.current?.quaternion.copy(beam.quaternion);
    const level = wide * amount.current * (0.27 + 0.16 * bass.current);
    beam.material.uniforms.level.value = level;
    // Compensate for inverse-square falloff at the floor. Closer surfaces
    // such as shoulders and the piano lid catch brighter highlights.
    const power = amount.current * (4.8 + 2.3 * bass.current);
    spot.intensity = length * length * power;
    // A dim virtual source below the boards approximates diffuse bounce
    // onto faces, clothing and furniture without another shadow pass.
    if (bounce.current) {
      bounce.current.visible = spot.visible;
      bounce.current.position.copy(spot.target.position);
      bounce.current.position.y -= 3;
      bounce.current.intensity = power * 21;
    }
  });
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
      <spotLight
        ref={light}
        color={color}
        position={origin}
        angle={beamAngle}
        penumbra={0.68}
        distance={52}
        castShadow
        shadow-mapSize={[256, 256]}
        shadow-camera-near={1}
        shadow-bias={-0.00008}
        shadow-normalBias={0.032}
      />
      <pointLight ref={bounce} color={color} distance={24} />
      <mesh
        ref={shaft}
        onBeforeRender={(_renderer, _scene, _camera, _geometry, material) => {
          // Shadow maps are allocated and updated after useFrame.
          const shadow = light.current?.shadow;
          if (!(material instanceof ShaderMaterial) || !shadow?.map) return;
          material.uniforms.shadowProjection.value.copy(shadow.matrix);
          material.uniforms.shadowDepth.value = shadow.map.depthTexture;
        }}
      >
        <cylinderGeometry args={[0.042, 1, 1, 32, 1, true]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={BackSide}
          blending={AdditiveBlending}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
        />
      </mesh>
    </>
  );
}

// Light through the window at each hour, and how much the monitor adds to it.
const daylight = {
  night: {
    sky: "#7897ff",
    sun: "#92baff",
    tv: "#adc5ff",
    desk: "#818aff",
    fill: 1,
    key: 1.2,
    screen: 13,
  },
  sunrise: {
    sky: "#c3ccff",
    sun: "#ffc9a6",
    tv: "#ffd2b0",
    desk: "#ffa98c",
    fill: 1.9,
    key: 2.7,
    screen: 7,
  },
  day: {
    sky: "#dcebff",
    sun: "#fff1dc",
    tv: "#ffe2c4",
    desk: "#ffbd9c",
    fill: 2.9,
    key: 3.6,
    screen: 4,
  },
  sunset: {
    sky: "#afccff",
    sun: "#ffba84",
    tv: "#ffc593",
    desk: "#ff9569",
    fill: 1.46,
    key: 2.48,
    screen: 7,
  },
};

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
  const { sky, rave, spectrum } = studio;
  const hour = daylight[sky.phase];
  const dim = overcast(sky.weather) ? 0.66 : 1;
  const palette = useMemo(
    () => ({
      sky: new Color(hour.sky),
      sun: new Color(hour.sun),
      tv: new Color(hour.tv),
      desk: new Color(hour.desk),
      piano: new Color("#ff9e59"),
    }),
    [hour],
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
    tint(hemi.current, palette.sky, violet, hour.fill, 0.52);
    tint(key.current, palette.sun, blue, hour.key * dim, 0.62);
    tint(fill.current, palette.tv, blue, 56, 40 * pulse);
    tint(left.current, palette.desk, pink, 124, 186 * pulse);
    tint(right.current, palette.piano, violet, 96, 230 * pulse);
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
        intensity={hour.screen}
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

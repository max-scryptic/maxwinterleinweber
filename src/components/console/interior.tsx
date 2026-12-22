import {
  useDeferredValue,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
} from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";
import { HEIGHT, roomModel, versionOf } from "@/lib/figure";
import { assemblyProgress } from "@/lib/piano-goal";
import type { Layout } from "./placement";
import { chair, type Walker } from "./walking";
import { Attention, rigScan, gait } from "./stride";
import { NameBadge } from "./name-badge";
import { MusicStand } from "./music-stand";
import { assembly } from "../piano/assembly";
import { studio as reflections } from "../piano/studio";
import { Block, Plant } from "./shapes";
import { GrandKeys } from "./grand-piano";
import type { StudioSound } from "./studio-sound";
import type { StudioState } from "./studio";
import { Contact, Floor } from "./surfaces";
import {
  back,
  floor,
  grandAt,
  grandYaw,
  floorLamp,
  isScan,
  maxAt,
  metre,
} from "./views";

const black = "#191931",
  cherry = "#703845",
  gold = "#dfa35c";
useGLTF.setDecoderPath("/draco/");
useGLTF.preload(versionOf(roomModel()).url);
useGLTF.preload("/piano/grand.glb");

function Max({
  studio,
  body,
}: {
  studio: StudioState;
  body: React.RefObject<Group | null>;
}) {
  // Keep the current model on its mark while the next capture loads.
  const id = useDeferredValue(studio.scan);
  const scan = versionOf(id);
  const { onScanReady } = studio;
  useEffect(() => onScanReady(id), [id, onScanReady]);
  const { scene } = useGLTF(scan.url);
  const attention = useMemo(() => new Attention(), []);
  const facing = useRef<Group>(null);
  const [palm, ahead] = useMemo(() => [new Vector3(), new Vector3()], []);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const { model, rig } = useMemo(() => {
    const copy = scene.clone();
    const bounds = new Box3().setFromObject(copy, true);
    const center = bounds.getCenter(new Vector3());
    const scale = (metre * HEIGHT) / (bounds.max.y - bounds.min.y);
    copy.scale.multiplyScalar(scale);
    copy.position
      .set(-center.x, -bounds.min.y, -center.z)
      .multiplyScalar(scale);
    copy.traverse((mesh) => {
      if (mesh instanceof Mesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Opacity belongs to this instance, never to the cached scan.
        mesh.material = mesh.material.clone();
        const coverage = { value: 1 };
        mesh.material.userData.coverage = coverage;
        mesh.material.onBeforeCompile = (shader: {
          uniforms: Record<string, unknown>;
          fragmentShader: string;
        }) => {
          shader.uniforms.coverage = coverage;
          shader.fragmentShader =
            "uniform float coverage;\n" +
            shader.fragmentShader.replace(
              "#include <alphatest_fragment>",
              `
            #include <alphatest_fragment>
            if (coverage < 1.0) {
              vec2 block = floor(gl_FragCoord.xy / 3.0);
              float noise = fract(52.982 * fract(dot(block, vec2(0.06711,0.00584))));
              if (noise >= coverage) discard;
            }
          `,
            );
        };
      }
    });
    const mesh = copy.getObjectByProperty("isMesh", true);
    const rig = mesh instanceof Mesh ? rigScan(mesh, scan) : null;
    return { model: copy, rig };
  }, [scene, scan]);
  useFrame((_, delta) => {
    const walk = studio.walker;
    if (!body.current) return;
    const idle =
      studio.view === "room" &&
      !walk?.stride &&
      !walk?.sitting &&
      !walk?.approaching;
    attention.update(delta, idle, walk?.glance(), reduced.matches);
    const frame = gait(
      walk?.phase ?? 0,
      walk?.stride ?? 0,
      walk?.seated ?? 0,
      walk?.crossLegged,
      walk?.playingPiano,
    );
    if (studio.performing && !reduced.matches) {
      // The bass end is on his left, along the scan's positive X.
      frame.legs[0].elbow += 0.085 * studio.fx.hand("right");
      frame.legs[1].elbow += 0.085 * studio.fx.hand("left");
    }
    const { sip } = studio;
    sip.step(delta, reduced.matches, (cue) => studio.fx.play(cue));
    const { arm, raise, tip } = sip.pose;
    rig?.pose(
      frame,
      sip.active
        ? {
            yaw: attention.yaw * (1 - arm),
            pitch: attention.pitch * (1 - arm) - 0.13 * tip,
            shift: attention.shift,
            breath: attention.breath,
          }
        : attention,
    );
    // From in front of the chest up to the mouth.
    if (sip.active)
      rig?.reach(
        [
          MathUtils.lerp(-0.075, -0.052, raise),
          MathUtils.lerp(0.71, 0.852, raise),
          MathUtils.lerp(0.17, 0.112, raise),
        ],
        arm,
      );
    body.current.rotation.set(frame.lean, frame.twist, 0, "YXZ");
    body.current.position.set(
      frame.sway + attention.shift,
      -frame.drop + attention.breath,
      -frame.back,
    );
    if (sip.active && facing.current) {
      rig?.hand(palm);
      facing.current.getWorldDirection(ahead);
      sip.hold(palm, Math.atan2(ahead.x, ahead.z));
    }
  });
  useEffect(() => () => rig?.dispose(), [rig]);
  useEffect(
    () => () =>
      model.traverse((mesh) => {
        if (mesh instanceof Mesh) mesh.material.dispose();
      }),
    [model],
  );
  return (
    <group
      ref={facing}
      name="about"
      position={maxAt}
      rotation={[0, isScan(studio.view) ? studio.angle - 0.18 : -0.27, 0]}
    >
      <group rotation={[0, scan.yaw, 0]}>
        <primitive object={model} />
      </group>
    </group>
  );
}

function Grand({
  progress,
  walker,
  fx,
}: {
  progress: number;
  walker: Walker | null;
  fx: StudioSound;
}) {
  const { scene } = useGLTF("/piano/grand.glb");
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const manual = !!walker;
  const { group, build, bench, home } = useMemo(() => {
    const group = new Group();
    const copy = scene.clone();
    group.add(copy);
    const bench = manual ? copy.getObjectByName("bench") : undefined;
    // Move the actual bench, including the cushion and legs, outside both
    // the assembly animation and its translucent guide while it is in use.
    if (bench) {
      bench.traverse((mesh) => {
        if (mesh instanceof Mesh) mesh.material = mesh.material.clone();
      });
      group.add(bench);
    }
    const build = assembly(copy, group);
    copy.traverse((mesh) => {
      if (mesh instanceof Mesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return { group, build, bench, home: bench?.position.z ?? 0 };
  }, [scene, manual]);
  useFrame(() => {
    if (bench) bench.position.setZ(home + (walker?.benchOffset ?? 0) / metre);
  });
  useLayoutEffect(() => {
    const environment = reflections(gl);
    group.traverse((mesh) => {
      if (
        mesh instanceof Mesh &&
        mesh.material instanceof MeshStandardMaterial
      ) {
        mesh.material.envMap = environment.texture;
        mesh.material.envMapIntensity = 0.68;
      }
    });
    return () => {
      environment.dispose();
      group.traverse((mesh) => {
        if (mesh instanceof Mesh) mesh.material.dispose();
      });
    };
  }, [gl, group]);
  useLayoutEffect(() => {
    build(progress);
    invalidate();
  }, [build, progress, invalidate]);
  return (
    <group
      position={grandAt}
      rotation={[0, grandYaw, 0]}
      scale={metre}
      name="piano"
    >
      <primitive object={group} />
      <GrandKeys fx={fx} />
    </group>
  );
}

export function Seat({ walker }: { walker: Walker | null }) {
  const swivel = useRef<Group>(null);
  useFrame(() => {
    if (swivel.current)
      swivel.current.rotation.y = walker?.chairYaw ?? chair.yaw;
  });
  return (
    <group position={[chair.x, floor, chair.z]}>
      <Contact width={7} depth={6} />
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, i * 1.25664, 0]}>
          <Block at={[0, 0.52, 1.1]} size={[0.24, 0.22, 2.3]} color={black} />
          <mesh position={[0, 0.27, 2.14]}>
            <sphereGeometry args={[0.27, 8, 6]} />
            <meshStandardMaterial color={black} />
          </mesh>
        </group>
      ))}
      <group ref={swivel}>
        <Block at={[0, 1.78, 0]} size={[0.51, 3.1, 0.51]} color="#3e364c" />
        <Block
          at={[0, 3.16, 0]}
          size={[3.94, 0.76, 3.68]}
          color="#373147"
          radius={0.32}
        />
        <Block at={[0, 4.73, 1.72]} size={[0.66, 3.1, 0.22]} color={black} />
        <group rotation={[0.12, 0, 0]} position={[0, 5.81, 1.63]}>
          <Block
            at={[0, 0, 0]}
            size={[3.85, 3.79, 0.68]}
            color="#2f2c46"
            radius={0.3}
          />
          <Block
            at={[0, 0, 0.34]}
            size={[3.41, 3.4, 0.055]}
            color="#47374c"
            radius={0.035}
          />
        </group>
        {[-1.91, 1.91].map((x) => (
          <group key={x}>
            <Block at={[x, 3.82, 0]} size={[0.19, 1.6, 0.29]} color={black} />
            <Block
              at={[x, 4.58, 0]}
              size={[0.44, 0.23, 2.19]}
              radius={0.08}
              color={black}
            />
          </group>
        ))}
      </group>
    </group>
  );
}

function Decor({ floorLight }: { floorLight: boolean }) {
  return (
    <>
      <group position={[10.4, floor, -0.94]} scale={1.97}>
        <Contact width={2.6} depth={2.6} />
        <Plant />
      </group>
      <group position={[-22, floor, 0.8]} scale={2.43}>
        <Contact width={2.6} depth={2.6} />
        <Plant />
      </group>
      <group name="floor-lamp" position={floorLamp}>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[1.5, 1.65, 0.26, 22]} />
          <meshStandardMaterial color={black} />
        </mesh>
        <Block at={[0, 5.3, 0]} size={[0.18, 10.6, 0.18]} color={gold} />
        <mesh position={[0, 10.43, 0]}>
          <cylinderGeometry args={[1.68, 2.23, 3.28, 18]} />
          <meshStandardMaterial
            color="#b39b84"
            emissive={floorLight ? "#ffa552" : "#000000"}
          />
        </mesh>
        <mesh position={[0, 12.08, 0]}>
          <cylinderGeometry args={[1.69, 1.69, 0.05, 18]} />
          <meshStandardMaterial
            color="#cab7a2"
            emissive={floorLight ? "#fff3a4" : "#000000"}
          />
        </mesh>
        <pointLight
          position={[0, 9.1, 0]}
          color="#ff983f"
          intensity={floorLight ? 98 : 0}
          distance={18}
        />
      </group>
      <group position={[16.45, 5.2, back]} scale={0.91}>
        {[0, 4.1].map((y) => (
          <group key={y} position={[0, y, 0]}>
            <Block at={[0, 0, 1.03]} size={[10.8, 0.34, 2.06]} color={cherry} />
            {Array.from({ length: 12 }, (_, i) => (
              <Block
                key={i}
                at={[-4.8 + i * 0.33, 1.41, 0.87]}
                size={[0.31, 2.47, 1.42]}
                color={
                  ["#cc815b", "#713546", "#456374", "#ead1a7", "#252544"][i % 5]
                }
              />
            ))}
            <Block
              at={[1.16, 1.8, 0.73]}
              size={[3.33, 3.33, 0.25]}
              color={y ? "#393954" : "#171627"}
            />
            <mesh position={[1.16, 1.8, 0.9]}>
              <circleGeometry args={[1.43, 32]} />
              <meshStandardMaterial color="#090817" />
            </mesh>
            <mesh position={[1.16, 1.8, 0.95]}>
              <circleGeometry args={[0.47, 20]} />
              <meshBasicMaterial color={y ? "#ef6744" : gold} />
            </mesh>
            <group position={[4.21, 0.18, 1]} scale={0.87}>
              <Plant />
            </group>
            <mesh position={[0, -0.18, 1.33]}>
              <boxGeometry args={[10.38, 0.055, 0.15]} />
              <meshBasicMaterial color="#ffb54d" />
            </mesh>
          </group>
        ))}
      </group>
      {[6.9, 14.7].map((z) => (
        <group key={z} position={[30.9, 8, z]}>
          <Block at={[0, 0, 0]} size={[0.26, 9, 6]} color={black} />
          {Array.from({ length: 10 }, (_, i) => (
            <Block
              key={i}
              at={[-0.28, 0, i * 0.6 - 2.73]}
              size={[0.36, 8.83, 0.34]}
              color={i % 2 ? "#ac5143" : "#8c4243"}
            />
          ))}
        </group>
      ))}
      <group position={[-24.5, floor, 11.8]}>
        <Block at={[0, 1.4, 0]} size={[3.8, 2.8, 3.85]} color="#7a4140" />
        {Array.from({ length: 9 }, (_, i) => (
          <Block
            key={i}
            at={[0, 2.66, -1.6 + i * 0.37]}
            size={[3.45, 3.12, 0.21]}
            color={["#252540", "#cb675d", "#714558", "#e9ae70"][i % 4]}
          />
        ))}
      </group>
    </>
  );
}

export function Interior({
  studio,
  layout,
}: {
  studio: StudioState;
  layout: Layout;
}) {
  return (
    <>
      <Floor />
      <Decor floorLight={studio.floorLight} />
      <MusicStand layout={layout} view={studio.view} preview={studio.preview} />

      <Grand
        walker={studio.walker}
        fx={studio.fx}
        progress={assemblyProgress(studio.preview)}
      />
    </>
  );
}

export function Character({
  studio,
  layout,
}: {
  studio: StudioState;
  layout: Layout;
}) {
  const body = useRef<Group>(null);
  const hip = floor + (metre * HEIGHT) / 2;
  return (
    <>
      <group position={[maxAt[0], hip, maxAt[2]]} rotation={[0, -0.27, 0]}>
        <group ref={body}>
          <group rotation={[0, 0.27, 0]}>
            <group position={[-maxAt[0], -hip, -maxAt[2]]}>
              <Max studio={studio} body={body} />
              <NameBadge
                layout={layout}
                open={studio.view === "badge" || isScan(studio.view)}
                inspecting={isScan(studio.view)}
              />
            </group>
          </group>
        </group>
      </group>
      <group position={maxAt}>
        <Contact width={6.4} depth={4.5} />
      </group>
    </>
  );
}

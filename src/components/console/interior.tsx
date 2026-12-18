import { useMemo, useLayoutEffect } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { HEIGHT, OPENING, versionOf } from "@/lib/figure";
import { assembly } from "../piano/assembly";
import { floorFire } from "../piano/fire";
import { studio as reflections } from "../piano/studio";
import { Block, Plant } from "./shapes";
import { Cord, type StudioState } from "./studio";
import { Contact, Floor } from "./surfaces";
import {
  back,
  floor,
  grandAt,
  grandYaw,
  maxAt,
  metre,
  tripodAt,
} from "./views";

const black = "#191931",
  cherry = "#703845",
  gold = "#dfa35c";
useGLTF.preload(versionOf(OPENING).url);
useGLTF.preload("/piano/grand.glb");

function Max() {
  const scan = versionOf(OPENING);
  const { scene } = useGLTF(scan.url);
  const model = useMemo(() => {
    const copy = scene.clone();
    const bounds = new Box3().setFromObject(copy, true);
    const center = bounds.getCenter(new Vector3());
    const scale = (metre * HEIGHT) / (bounds.max.y - bounds.min.y);
    copy.scale.multiplyScalar(scale);
    copy.position
      .set(-center.x, -bounds.min.y, -center.z)
      .multiplyScalar(scale);
    copy.traverse((mesh) => {
      if (mesh instanceof Mesh) mesh.castShadow = true;
    });
    return copy;
  }, [scene]);
  return (
    <group name="about" position={maxAt} rotation={[0, scan.yaw - 0.27, 0]}>
      <primitive object={model} />
    </group>
  );
}

function Grand({ progress }: { progress: number }) {
  const { scene } = useGLTF("/piano/grand.glb");
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const { group, build, fire } = useMemo(() => {
    const group = new Group();
    const copy = scene.clone();
    group.add(copy);
    const build = assembly(copy, group);
    const fire = floorFire();
    fire.flames.position.y = 0.002;
    group.add(fire.flames);
    copy.traverse((mesh) => {
      if (mesh instanceof Mesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return { group, build, fire };
  }, [scene]);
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
      fire.flames.traverse((object) => {
        if (object instanceof Mesh) object.geometry.dispose();
      });
    };
  }, [gl, group, fire]);
  useLayoutEffect(() => {
    build(progress);
    invalidate();
  }, [build, progress, invalidate]);
  useFrame(({ clock, invalidate }) => {
    const animate =
      progress < 0 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fire.update(Math.max(0, -progress), animate ? clock.elapsedTime : 0);
    if (animate) invalidate();
  });
  return (
    <group
      position={grandAt}
      rotation={[0, grandYaw, 0]}
      scale={metre}
      name="piano"
    >
      <primitive object={group} />
    </group>
  );
}

function Camera() {
  return (
    <group position={tripodAt} name="videos">
      {[0, 2.094, 4.189].map((a) => (
        <group key={a} rotation={[0, a, 0]}>
          <group position={[0, 3.7, 1.15]} rotation={[-0.301, 0, 0]}>
            <Block at={[0, 0, 0]} size={[0.19, 7.72, 0.19]} color={black} />
            <Block
              at={[0, 1.92, 0]}
              size={[0.25, 3.83, 0.25]}
              color="#635266"
            />
            <Block at={[0, 0, 0]} size={[0.34, 0.3, 0.34]} color={black} />
          </group>
        </group>
      ))}
      <group position={[0, 8.52, 0]} rotation={[0, 0.85, 0]}>
        <Block at={[0, -0.9, 0]} size={[1.18, 0.65, 1.46]} color={black} />
        <Block
          at={[0, 0, 0]}
          size={[1.56, 1.46, 2.36]}
          radius={0.16}
          color="#423654"
        />
        <Block at={[0, 1.04, 0]} size={[0.34, 0.28, 2.1]} color={black} />
        <Block at={[0, 0.81, 0.8]} size={[0.33, 0.32, 0.33]} color={black} />
        <Block at={[-1.55, 0, -0.83]} size={[1.71, 1.29, 0.19]} color={black} />
        <mesh position={[-1.55, 0, -0.72]}>
          <boxGeometry args={[1.47, 1.05, 0.02]} />
          <meshBasicMaterial color="#ffa176" />
        </mesh>
        <Block
          at={[-1.55, -0.26, -0.69]}
          size={[1.48, 0.54, 0.04]}
          color="#766bc0"
        />
        <mesh position={[-0.81, 0.37, 0.57]}>
          <boxGeometry args={[0.07, 0.2, 0.25]} />
          <meshBasicMaterial color="#ff3823" />
        </mesh>
        <mesh position={[0, 0, 2.452]}>
          <circleGeometry args={[0.53, 20]} />
          <meshStandardMaterial color="#56609c" metalness={0.3} />
        </mesh>
        <mesh position={[0, 0, 2.46]}>
          <circleGeometry args={[0.4, 20]} />
          <meshBasicMaterial color="#191939" />
        </mesh>
        <mesh position={[-0.18, 0.24, 2.47]}>
          <circleGeometry args={[0.09, 12]} />
          <meshBasicMaterial color="#d9eaff" />
        </mesh>
        <mesh position={[-1.81, 0.13, -0.69]}>
          <circleGeometry args={[0.18, 12]} />
          <meshBasicMaterial color="#fff4a8" />
        </mesh>
        {[-0.5, -0.2, 0.1].map((z) => (
          <Block
            key={z}
            at={[-0.79, 0.16, z]}
            size={[0.08, 0.14, 0.15]}
            color="#b6928e"
          />
        ))}
        {[1.47, 1.88, 2.24].map((z, i) => (
          <mesh
            key={z}
            position={[0, 0, z]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry
              args={[i === 1 ? 0.61 : 0.73, i === 1 ? 0.61 : 0.73, 0.41, 16]}
            />
            <meshStandardMaterial color={i === 1 ? "#796479" : black} />
          </mesh>
        ))}
      </group>
      <Cord
        points={[
          [0, 8, -0.58],
          [-0.84, 4.1, -0.78],
          [-0.84, 0.1, 1],
          [-2, 0.08, 2.8],
          [-3.6, 0.08, 3.4],
          [-4.55, 0.1, 1.4],
          [-6, 0.1, 0.7],
        ]}
      />
    </group>
  );
}

function Seat() {
  return (
    <group position={[-0.6, floor, 11.4]} rotation={[0, 0.38, 0]}>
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
  );
}

function Decor({ hideLamp }: { hideLamp: boolean }) {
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
      <group position={[27.8, floor, 9.3]}>
        <group visible={!hideLamp}>
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[1.5, 1.65, 0.26, 22]} />
            <meshStandardMaterial color={black} />
          </mesh>
          <Block at={[0, 5.3, 0]} size={[0.18, 10.6, 0.18]} color={gold} />
          <mesh position={[0, 10.43, 0]}>
            <cylinderGeometry args={[1.68, 2.23, 3.28, 18]} />
            <meshBasicMaterial color="#ffb765" />
          </mesh>
          <mesh position={[0, 12.08, 0]}>
            <cylinderGeometry args={[1.69, 1.69, 0.05, 18]} />
            <meshBasicMaterial color="#fff5b0" />
          </mesh>
        </group>
        <pointLight
          position={[0, 9.1, 0]}
          color="#ff983f"
          intensity={98}
          distance={18}
        />
      </group>
      <group position={[15, 6.9, back]}>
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
      <group position={[-21, floor, 11.8]}>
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

export function Interior({ studio }: { studio: StudioState }) {
  return (
    <>
      <Floor />
      <Decor hideLamp={studio.view === "piano"} />
      <Camera />
      <group position={tripodAt}>
        <Contact width={6} depth={5.6} />
      </group>
      <group visible={studio.view !== "desk" && studio.view !== "activity"}>
        <Max />
        <group position={maxAt}>
          <Contact width={6.4} depth={4.5} />
        </group>
      </group>
      <Grand progress={studio.progress} />
      <group visible={studio.view !== "desk"}>
        <Seat />
      </group>
    </>
  );
}

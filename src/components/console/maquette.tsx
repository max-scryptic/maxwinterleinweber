import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, LinearFilter, MathUtils } from "three";
import { art, Block } from "./shapes";
import { Contact } from "./surfaces";
import { modelAt } from "./views";
import {
  base,
  contributions,
  dateLabel,
  type Building,
  type ModelView,
} from "./model-layout";
import { district, landmark } from "./miniatures";

function Landmark({
  building,
  lit,
  index,
  reduced,
}: {
  building: Building;
  lit: boolean;
  index: number;
  reduced: MediaQueryList;
}) {
  const { day, seed, height } = building;
  const mesh = useMemo(
    () => landmark({ day, seed, height }),
    [day, seed, height],
  );
  useEffect(() => () => mesh.dispose(), [mesh]);
  const group = useRef<Group>(null);
  const current = useRef(building.height);
  useFrame(({ invalidate }, dt) => {
    if (!group.current) return;
    const h = building.height;
    current.current = reduced.matches
      ? h
      : MathUtils.damp(current.current, h, 10, Math.min(dt, 0.12));
    if (Math.abs(current.current - h) < 0.003) current.current = h;
    else invalidate();
    group.current.scale.y = current.current / h;
  });
  return (
    <group
      ref={group}
      name={"day-" + index}
      position={[building.x, 0.026, building.z]}
    >
      <mesh geometry={mesh} castShadow receiveShadow>
        <meshLambertMaterial
          vertexColors
          color={lit ? "#72eeff" : "#ffffff"}
          emissive={lit ? "#197db1" : "#241b18"}
        />
      </mesh>
    </group>
  );
}

function Plaque({ model, active }: { model: ModelView; active?: Building }) {
  const { total, range, limit, offset } = model;
  const face = useMemo(() => {
    const t = art(1200, 200, (c) => {
      c.fillStyle = "#112a32";
      c.fillRect(0, 0, 1200, 200);
      c.strokeStyle = "#b8915b";
      c.lineWidth = 4;
      c.strokeRect(9, 9, 1182, 182);
      c.textAlign = "center";
      c.fillStyle = "#ffd49a";
      c.font = "bold 78px Georgia, serif";
      c.fillText("GitHub", range ? 191 : 600, 125);
      if (!range) return;
      c.font = "bold 55px monospace";
      c.fillText("↗", 367, 116);
      c.fillRect(422, 35, 3, 130);
      c.fillStyle = active ? "#8ee8ff" : "#9ae8bf";
      c.font = "bold 74px monospace";
      c.fillText(
        (active ? dateLabel(active.day) : range).toUpperCase(),
        810,
        85,
        695,
      );
      c.font = "bold 67px monospace";
      c.fillStyle = "#fff0ca";
      c.fillText(
        active
          ? contributions(active.day.count)
          : total.toLocaleString("en-GB") + " in the past year",
        810,
        158,
        688,
      );
    });
    t.magFilter = LinearFilter;
    return t;
  }, [active, range, total]);
  useEffect(() => () => face.dispose(), [face]);
  return (
    <group position={[0, 0, base.panelZ]}>
      <group name="github-link">
        <Block
          at={[0, 0.027, 0]}
          size={[4.84, 0.066, 0.851]}
          color="#b58248"
          radius={0.026}
        />
        <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.76, 0.79]} />
          <meshBasicMaterial map={face} />
        </mesh>
      </group>
      {([1, -1] as const).map((dir) => {
        const enabled = dir === 1 ? offset < limit : offset > 0;
        return (
          <group
            key={dir}
            name={"page-" + dir}
            position={[-dir * base.arrowX, 0, 0]}
          >
            <mesh position={[0, 0.055, 0]}>
              <cylinderGeometry args={[0.391, 0.4, 0.12, 32]} />
              <meshStandardMaterial color="#261c25" />
            </mesh>
            <mesh position={[0, 0.09, 0]}>
              <cylinderGeometry args={[0.336, 0.36, 0.115, 32]} />
              <meshBasicMaterial color={enabled ? "#efba70" : "#685049"} />
            </mesh>
            <mesh
              position={[dir * 0.022, 0.15, 0]}
              rotation={[-Math.PI / 2, 0, dir === 1 ? Math.PI : 0]}
            >
              <circleGeometry args={[0.188, 3]} />
              <meshBasicMaterial color="#302032" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function Maquette({
  model,
  highlight,
}: {
  model: ModelView;
  highlight: string | null;
}) {
  const terrain = useMemo(() => district(), []);
  useEffect(() => () => terrain.dispose(), [terrain]);
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const active =
    model.buildings.find((_, i) => highlight === "day-" + i) ?? model.selected;
  return (
    <group position={modelAt}>
      <Contact width={10} depth={9} />
      <group name="maquette">
        <Block
          at={[0, 0.116, 0]}
          size={[base.width - 0.18, 0.232, base.depth - 0.18]}
          color="#34202b"
          radius={0.06}
        />
        <Block
          at={[0, 0.203, 0]}
          size={[base.width - 0.08, 0.04, base.depth - 0.08]}
          color="#e5ad62"
        />
        <Block
          at={[0, 0.323, 0]}
          size={[base.width, 0.214, base.depth]}
          color="#88452e"
          radius={0.055}
        />
        <group position={[0, base.top, 0]}>
          <Block
            at={[0, -0.018, -0.41]}
            size={[7, 0.045, 5.48]}
            color="#e7b05f"
          />
          <Block
            at={[0, -0.011, -0.41]}
            size={[6.91, 0.04, 5.38]}
            color="#52616a"
          />
          <mesh geometry={terrain} castShadow receiveShadow>
            <meshLambertMaterial vertexColors emissive="#211812" />
          </mesh>
          {model.buildings.map((building, i) => (
            <Landmark
              key={i}
              building={building}
              index={i}
              reduced={reduced}
              lit={building === active}
            />
          ))}
          <Plaque model={model} active={active} />
        </group>
      </group>
      <pointLight
        position={[-1, 5, 0]}
        intensity={38}
        distance={10}
        color="#fff0cb"
      />
    </group>
  );
}

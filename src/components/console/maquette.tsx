import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, LinearFilter, MathUtils } from "three";
import { githubMarkPath } from "../marks";
import { art, Block } from "./shapes";
import { Contact } from "./surfaces";
import { modelAt } from "./views";
import {
  contributions,
  dateLabel,
  palette,
  type ModelView,
  type Cell,
} from "./model-layout";
import { towers } from "./miniatures";

const gold = "#ffc88b",
  paper = "#ffeed1",
  mint = "#91eab0";
function faceplate(model: ModelView) {
  const { frame: f, months, step, cells, total } = model;
  const { compact, width, depth, headerZ, legendZ } = f;
  const scale = 200;
  const map = art(Math.round(width * scale), Math.round(depth * scale), (c) => {
    c.translate(c.canvas.width / 2, c.canvas.height / 2);
    c.scale(scale, scale);
    function label(
      text: string,
      x: number,
      z: number,
      size: number,
      color: string,
      align: CanvasTextAlign = "left",
      max = width,
    ) {
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = "middle";
      c.font = "bold " + size + "px monospace";
      c.fillText(text, x, z, max);
    }
    c.fillStyle = "#101e24";
    c.fillRect(-width / 2, -depth / 2, width, depth);
    const margin = width / 2 - 0.46;
    c.fillStyle = "#3e5352";
    c.fillRect(-margin, compact ? -2.055 : -1.135, margin * 2, 0.013);
    c.fillRect(-margin, compact ? 1.635 : 0.857, margin * 2, 0.013);
    if (cells.length) {
      const size = compact ? 0.245 : 0.14;
      for (const { column, name } of months) {
        label(
          name,
          Math.min(f.left + column * step, margin - size * 1.85),
          compact ? -1.8 : -0.904,
          size,
          paper,
        );
      }
      for (const [row, name] of [
        [1, "Mon"],
        [3, "Wed"],
        [5, "Fri"],
      ] as const)
        label(
          name,
          f.left - 0.089,
          f.centerZ + (row - 3) * f.rowStep,
          size,
          "#b4c7c9",
          "right",
        );
      const swatch = compact ? 0.224 : 0.135;
      const start = margin - swatch * 10.4;
      label("Less", start - swatch * 0.74, legendZ, size, "#bdcfcf", "right");
      palette.forEach((color, i) => {
        c.fillStyle = color;
        c.fillRect(
          start + swatch * 1.33 * i,
          legendZ - swatch / 2,
          swatch,
          swatch,
        );
      });
      label("More", margin, legendZ, size, "#bdcfcf", "right");
      if (compact) label("Activity", -margin, legendZ, size, "#bdcfcf");
      if (compact) {
        label(
          contributions(total),
          margin,
          headerZ - 0.158,
          0.295,
          mint,
          "right",
          3.82,
        );
        label(
          "in the last year",
          margin,
          headerZ + 0.164,
          0.25,
          "#c8d2ce",
          "right",
        );
      } else {
        label(
          contributions(total) + " in the last year",
          margin,
          headerZ,
          0.174,
          mint,
          "right",
        );
      }
    } else {
      label(
        "Activity unavailable",
        0,
        0,
        compact ? 0.36 : 0.27,
        paper,
        "center",
      );
    }
  });
  map.repeat.set((width - 0.36) / width, (depth - 0.36) / depth);
  map.offset.set(0.18 / width, 0.18 / depth);
  map.magFilter = LinearFilter;
  return map;
}

function Profile({ model }: { model: ModelView }) {
  const logo = useMemo(
    () =>
      art(560, 144, (c) => {
        c.save();
        c.fillStyle = paper;
        c.translate(8, 14);
        c.scale(7, 7);
        c.fill(new Path2D(githubMarkPath));
        c.restore();
        c.fillStyle = paper;
        c.font = "bold 93px Arial, sans-serif";
        c.fillText("GitHub", 144, 103);
        c.strokeStyle = gold;
        c.lineWidth = 10;
        c.beginPath();
        c.moveTo(482, 98);
        c.lineTo(534, 46);
        c.moveTo(490, 46);
        c.lineTo(534, 46);
        c.lineTo(534, 90);
        c.stroke();
      }),
    [],
  );
  useEffect(() => () => logo.dispose(), [logo]);
  const { frame: f } = model;
  const w = f.compact ? 2.15 : 1.58;
  return (
    <mesh
      name="github-link"
      position={[-f.width / 2 + 0.46 + w / 2, 0.012, f.headerZ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[w, (w * 144) / 560]} />
      <meshBasicMaterial map={logo} transparent depthWrite={false} />
    </mesh>
  );
}

function Readout({ model, active }: { model: ModelView; active?: Cell }) {
  const { cells, frame: f } = model;
  const { compact } = f;
  const w = compact ? 4.55 : 5.12,
    h = compact ? 0.78 : 0.59;
  const display = useMemo(
    () =>
      art(1200, 200, (c) => {
        c.fillStyle = "#091618";
        c.fillRect(0, 0, 1200, 200);
        c.strokeStyle = "#425e55";
        c.lineWidth = 5;
        c.strokeRect(2.5, 2.5, 1195, 195);
        c.textAlign = "center";
        c.textBaseline = "middle";
        const day = active?.day;
        const first = cells[0].day,
          last = cells[cells.length - 1].day;
        const when = day
          ? dateLabel(day)
          : dateLabel(first) + " – " + dateLabel(last);
        const amount = day ? contributions(day.count) : "";
        if (compact) {
          c.font = "bold 80px monospace";
          c.fillStyle = day ? gold : paper;
          c.fillText(when, 600, day ? 60 : 103, 1110);
          c.fillStyle = mint;
          c.fillText(amount, 600, 146, 1090);
        } else {
          c.font = "bold 69px monospace";
          c.fillStyle = day ? gold : paper;
          c.fillText(when, day ? 272 : 600, 104, day ? 482 : 1100);
          c.fillStyle = mint;
          c.fillText(amount, 852, 104, 635);
        }
      }),
    [active, cells, compact],
  );
  useEffect(() => () => display.dispose(), [display]);
  return (
    <mesh
      position={[compact ? 0 : -1.57, 0.013, f.panelZ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={display} />
    </mesh>
  );
}

function Calendar({
  model,
  active,
  focused,
}: {
  model: ModelView;
  active?: Cell;
  focused: boolean;
}) {
  const { frame: f, offset, limit, step } = model;
  const geometry = useMemo(() => towers(model), [model]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const blocks = useRef<Group>(null);
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  // The skyline settles into seven readable rows as the camera approaches.
  useFrame(({ invalidate }, delta) => {
    const group = blocks.current;
    if (!group) return;
    const target = focused ? 1 : 3;
    const y = reduced.matches
      ? target
      : MathUtils.damp(group.scale.y, target, 6, Math.min(delta, 0.12));
    if (Math.abs(y - target) < 0.002) group.scale.y = target;
    else {
      group.scale.y = y;
      invalidate();
    }
  });
  const size = Math.min(step, f.rowStep) * 0.86;
  return (
    <>
      <group ref={blocks}>
        <mesh geometry={geometry}>
          <meshBasicMaterial vertexColors />
        </mesh>
        {active && (
          <mesh
            name={"day-" + active.day.date}
            position={[active.x, active.height / 2, active.z]}
          >
            <boxGeometry args={[size, active.height + 0.012, size]} />
            <meshBasicMaterial color={gold} />
          </mesh>
        )}
      </group>
      <Readout model={model} active={active} />
      {limit > 0 &&
        ([1, -1] as const).map((dir) => {
          const enabled = dir === 1 ? offset < limit : offset > 0;
          return (
            <group
              key={dir}
              name={"page-" + dir}
              position={[-dir * f.arrowX, 0, f.panelZ]}
            >
              <mesh position={[0, 0.055, 0]}>
                <cylinderGeometry args={[0.37, 0.39, 0.12, 32]} />
                <meshStandardMaterial color="#100f16" />
              </mesh>
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.317, 0.34, 0.115, 32]} />
                <meshBasicMaterial color={enabled ? gold : "#52483f"} />
              </mesh>
              <mesh
                position={[dir * 0.02, 0.15, 0]}
                rotation={[-Math.PI / 2, 0, dir === 1 ? Math.PI : 0]}
              >
                <circleGeometry args={[0.172, 3]} />
                <meshBasicMaterial color="#29232a" />
              </mesh>
            </group>
          );
        })}
    </>
  );
}

export function Maquette({
  model,
  active,
  focused,
}: {
  model: ModelView;
  active?: Cell;
  focused: boolean;
}) {
  const { width, depth, top } = model.frame;
  const map = useMemo(() => faceplate(model), [model]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={modelAt}>
      <Contact width={width * 1.4} depth={depth * 1.45} />
      <group name="maquette">
        <Block
          at={[0, 0.11, 0]}
          size={[width - 0.14, 0.22, depth - 0.14]}
          color="#331e22"
          radius={0.06}
        />
        <Block
          at={[0, 0.197, 0]}
          size={[width - 0.06, 0.044, depth - 0.06]}
          color="#e6ab5f"
        />
        <Block
          at={[0, 0.315, 0]}
          size={[width, 0.21, depth]}
          color="#87482d"
          radius={0.065}
        />
        <Block
          at={[0, 0.405, 0]}
          size={[width - 0.28, 0.045, depth - 0.28]}
          color="#f5c177"
          radius={0.02}
        />
        <group position={[0, top, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[width - 0.36, depth - 0.36]} />
            <meshBasicMaterial map={map} />
          </mesh>
          <Profile model={model} />
          {model.cells.length > 0 && (
            <Calendar model={model} active={active} focused={focused} />
          )}
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <group
                key={x + "," + z}
                position={[x * (width / 2 - 0.305), 0, z * (depth / 2 - 0.305)]}
              >
                <mesh>
                  <cylinderGeometry args={[0.049, 0.058, 0.035, 12]} />
                  <meshBasicMaterial color="#daa969" />
                </mesh>
                <mesh position={[0, 0.019, 0]} rotation={[0, x * 0.7, 0]}>
                  <boxGeometry args={[0.07, 0.004, 0.014]} />
                  <meshBasicMaterial color="#775038" />
                </mesh>
              </group>
            )),
          )}
        </group>
      </group>
    </group>
  );
}

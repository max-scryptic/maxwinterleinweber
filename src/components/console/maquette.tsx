import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  DoubleSide,
  Group,
  LinearFilter,
  Matrix4,
  type InstancedMesh,
  type MeshBasicMaterial,
  type ShaderMaterial,
  MathUtils,
  type Texture,
} from "three";
import { githubMarkPath } from "../marks";
import { art, Block } from "./shapes";
import { Contact } from "./surfaces";
import { modelAt, projectionPitch, projectionPose } from "./views";
import {
  contributions,
  dateLabel,
  palette,
  type ModelView,
  type Cell,
} from "./model-layout";
import type { Walker } from "./walking";
import { towers } from "./miniatures";

const mint = "#72ffcd",
  ice = "#d7fbff",
  gold = "#ffc27c",
  graphite = "#182038";
type Frame = ModelView["frame"];

function useMap(map: Texture) {
  useEffect(() => () => map.dispose(), [map]);
  return map;
}

function Heading({
  model,
  ink,
}: {
  model: ModelView;
  ink: RefObject<MeshBasicMaterial | null>;
}) {
  const { frame: f, total, cells } = model;
  const { compact, headerWidth: width, header } = f;
  const available = cells.length > 0;
  const map = useMap(
    useMemo(
      () =>
        art(1536, compact ? 400 : 168, (c) => {
          const h = c.canvas.height;
          const g = c.createLinearGradient(0, 0, 1536, 0);
          g.addColorStop(0, "#03172100");
          g.addColorStop(0.1, "#031721e6");
          g.addColorStop(0.9, "#031721e6");
          g.addColorStop(1, "#03172100");
          c.fillStyle = g;
          c.fillRect(0, 0, 1536, h);
          c.textBaseline = "middle";
          c.shadowBlur = 18;
          c.shadowColor = "#1eeabb88";
          c.save();
          c.translate(compact ? 424 : 126, compact ? 48 : 40);
          const scale = compact ? 8.8 : 5.1;
          c.scale(scale, scale);
          c.fillStyle = ice;
          c.fill(new Path2D(githubMarkPath));
          c.restore();
          c.font = compact ? "bold 130px Arial" : "bold 78px Arial";
          c.fillStyle = ice;
          c.fillText("GitHub", compact ? 599 : 235, compact ? 127 : 86);
          c.strokeStyle = mint;
          c.lineWidth = compact ? 13 : 8;
          const x = compact ? 1050 : 522,
            y = compact ? 146 : 101,
            d = compact ? 59 : 34;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + d, y - d);
          c.moveTo(x + 4, y - d);
          c.lineTo(x + d, y - d);
          c.lineTo(x + d, y - 4);
          c.stroke();
          c.fillStyle = mint;
          c.font = compact ? "bold 78px monospace" : "bold 43px monospace";
          c.textAlign = compact ? "center" : "right";
          c.fillText(
            available
              ? contributions(total) + " in the last year"
              : "Activity unavailable",
            compact ? 768 : 1410,
            compact ? 290 : 87,
            compact ? 1320 : 805,
          );
          c.fillStyle = "#50edcd";
          c.fillRect(145, h - 5, 1246, 3);
          c.fillRect(145, h - 10, 64, 8);
          c.fillRect(1327, h - 10, 64, 8);
        }),
      [compact, total, available],
    ),
  );
  return (
    <mesh
      name="github-link"
      position={[0, header / Math.cos(projectionPitch), 0]}
      rotation={[-projectionPitch, 0, 0]}
    >
      <planeGeometry args={[width, (width * (compact ? 400 : 168)) / 1536]} />
      <meshBasicMaterial ref={ink} map={map} transparent alphaTest={0.025} />
    </mesh>
  );
}

function streets(model: ModelView) {
  const { frame: f, months, step } = model;
  const { width, depth, city, compact, left, rowStep } = f;
  const scale = 180;
  const map = art(Math.round(width * scale), Math.round(depth * scale), (c) => {
    c.translate(c.canvas.width / 2, c.canvas.height / 2);
    c.scale(scale, scale);
    c.fillStyle = "#041c30ed";
    c.strokeStyle = "#50f7dc";
    c.lineWidth = 0.026;
    c.beginPath();
    c.roundRect(
      -width / 2 + 0.025,
      -depth / 2 + 0.025,
      width - 0.05,
      depth - 0.05,
      0.09,
    );
    c.fill();
    c.stroke();
    for (const z of f.bands) {
      c.save();
      c.translate(0, z);
      for (let i = 0; i <= model.columns; i++) {
        c.fillStyle = i % 4 === 0 ? "#43fce072" : "#42caff45";
        c.fillRect(left + i * step - 0.005, -3.5 * rowStep, 0.01, 7 * rowStep);
      }
      for (let j = 0; j <= 7; j++) {
        c.fillStyle = "#45e3f254";
        c.fillRect(left, (j - 3.5) * rowStep - 0.005, f.gridWidth, 0.01);
      }
      c.restore();
    }
    c.fillStyle = mint;
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        c.fillRect(
          x * (width / 2 - 0.12),
          y * (depth / 2 - 0.12),
          -x * 0.24,
          0.026,
        );
        c.fillRect(
          x * (width / 2 - 0.12),
          y * (depth / 2 - 0.12),
          0.026,
          -y * 0.14,
        );
      }
    if (!model.cells.length) return;
    c.fillStyle = ice;
    c.textBaseline = "middle";
    const size = compact ? 0.24 : 0.275;
    c.font = "bold " + size + "px monospace";
    for (const { column, name, band } of months) {
      const center = f.bands[band];
      const x = Math.min(left + step * column, width / 2 - size * 2.7);
      c.fillRect(
        x,
        center + (city ? 1 : -1) * (rowStep * 3.5 + 0.04),
        0.025,
        city ? 0.072 : -0.072,
      );
      c.save();
      c.translate(
        x,
        center + (city ? 1 : -1) * (rowStep * 3.5 + (compact ? 0.34 : 0.365)),
      );
      if (city) c.scale(1, 1.84);
      c.fillText(name, 0, 0);
      c.restore();
    }
    if (!city) {
      c.textAlign = "right";
      for (const [row, day] of [
        [-2, "Mon"],
        [0, "Wed"],
        [2, "Fri"],
      ] as const) {
        for (const center of f.bands)
          c.fillText(day, left - 0.095, center + row * rowStep);
      }
      const z = depth / 2 - 0.34;
      c.fillText("Less", -size * 3.6, z);
      c.textAlign = "left";
      c.fillText("More", size * 3.6, z);
      palette.forEach((color, i) => {
        c.fillStyle = color;
        c.fillRect((i - 2) * size * 1.25 - size / 2, z - size / 2, size, size);
      });
    }
  });
  map.magFilter = LinearFilter;
  return map;
}

function Projector({ model, active }: { model: ModelView; active?: Cell }) {
  const { frame: f, cells } = model;
  const { baseWidth: width, compact, city } = f;
  const first = cells[0],
    last = cells.at(-1);
  const display = useMap(
    useMemo(
      () =>
        art(1200, 220, (c) => {
          c.fillStyle = "#03121c";
          c.fillRect(0, 0, 1200, 220);
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.shadowColor = "#07ffc57a";
          c.shadowBlur = 14;
          const day = active?.day;
          const range =
            first && last
              ? dateLabel(first.day) + " – " + dateLabel(last.day)
              : "GitHub";
          c.fillStyle = day ? gold : ice;
          if (compact) {
            c.font = "bold 94px monospace";
            c.fillText(
              day ? dateLabel(day) : first ? dateLabel(first.day) : range,
              600,
              62,
              1120,
            );
            c.fillStyle = mint;
            c.fillText(
              day
                ? contributions(day.count)
                : last
                  ? "– " + dateLabel(last.day)
                  : "",
              600,
              161,
              1110,
            );
          } else {
            c.font = "bold 71px monospace";
            c.fillText(
              day ? dateLabel(day) : range,
              day ? 266 : 600,
              112,
              day ? 463 : 1110,
            );
            c.fillStyle = mint;
            if (day) c.fillText(contributions(day.count), 843, 112, 618);
          }
        }),
      [compact, active, first, last],
    ),
  );
  const key = useMap(
    useMemo(
      () =>
        art(420, 160, (c) => {
          c.fillStyle = graphite;
          if (city) {
            for (let x = 0; x < 3; x++)
              for (let y = 0; y < 3; y++)
                c.fillRect(39 + 29 * x, 41 + 29 * y, 22, 22);
          } else {
            for (let i = 0; i < 3; i++) {
              const h = [56, 93, 73][i];
              c.fillRect(39 + 29 * i, 124 - h, 22, h);
            }
          }
          c.font = "bold 85px monospace";
          c.fillText(city ? "GRID" : "CITY", 161, 109, 223);
        }),
      [city],
    ),
  );
  return (
    <>
      <Contact width={width * 1.4} depth={4.1} />
      <Block
        at={[0, 0.17, 0]}
        size={[width - 0.25, 0.29, 2.37]}
        color="#131429"
        radius={0.08}
      />
      <Block
        at={[0, 0.32, 0]}
        size={[width - 0.15, 0.11, 2.45]}
        color="#b78157"
        radius={0.05}
      />
      <Block
        at={[0, 0.51, -0.16]}
        size={[width, 0.49, 2.25]}
        color="#34405b"
        radius={0.135}
      />
      <Block
        at={[0, 0.746, -0.22]}
        size={[width - 0.32, 0.045, 1.76]}
        color={graphite}
        radius={0.06}
      />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (width / 2 - 1.15), 0.784, -0.26]}>
          {Array.from({ length: 10 }, (_, i) => (
            <Block
              key={i}
              at={[(i - 4.5) * 0.149, 0, 0]}
              size={[0.074, 0.024, 1]}
              color="#080f21"
            />
          ))}
          <mesh position={[0, 0.02, 0.62]}>
            <boxGeometry args={[1.45, 0.025, 0.045]} />
            <meshBasicMaterial color={mint} />
          </mesh>
        </group>
      ))}
      <group
        position={[0, f.panelY, f.panelZ]}
        rotation={[-projectionPitch, 0, 0]}
      >
        <Block
          at={[0, 0, -0.17]}
          size={[width - 0.07, 1.03, 0.36]}
          color="#263246"
          radius={0.09}
        />
        <Block
          at={[f.readoutX, 0, 0]}
          size={[f.readoutWidth + 0.15, 0.84, 0.09]}
          color="#070e1a"
          radius={0.035}
        />
        <mesh position={[f.readoutX, 0, 0.055]}>
          <planeGeometry args={[f.readoutWidth, 0.68]} />
          <meshBasicMaterial map={display} />
        </mesh>
        {([1, -1] as const).map((dir) => {
          const enabled = city;
          return (
            <group
              key={dir}
              name={"spin-" + dir}
              position={[f.readoutX - dir * f.arrowX, 0, 0]}
            >
              <Block
                at={[0, 0, 0.06]}
                size={[0.79, 0.76, 0.18]}
                color="#0b1222"
                radius={0.06}
              />
              <Block
                at={[0, 0, 0.14]}
                size={[0.704, 0.65, 0.16]}
                color={enabled ? "#72b5c7" : "#39445a"}
                radius={0.045}
              />
              <mesh
                position={[dir * 0.028, 0, 0.23]}
                rotation={[0, 0, dir === 1 ? Math.PI : 0]}
              >
                <circleGeometry args={[0.195, 3]} />
                <meshBasicMaterial color={enabled ? ice : "#1c2b40"} />
              </mesh>
            </group>
          );
        })}
        <group position={[f.switchX, 0, 0]} name="projection-switch">
          <Block
            at={[0, 0, 0.06]}
            size={[f.switchWidth + 0.1, 0.76, 0.17]}
            color="#101423"
            radius={0.05}
          />
          <Block
            at={[0, 0, 0.155]}
            size={[f.switchWidth, 0.65, 0.15]}
            color="#ffac56"
            radius={0.044}
          />
          <mesh position={[0, 0, 0.236]}>
            <planeGeometry args={[f.switchWidth * 0.94, 0.55]} />
            <meshBasicMaterial map={key} transparent />
          </mesh>
        </group>
      </group>
    </>
  );
}

// Keep the carrier light faint. Slow shafts of light and a travelling
// pulse define the projection without filling the gap with solid colour.
const beamVertex = `
  varying vec2 beamUV;
  varying vec3 facing;
  void main() {
    beamUV = uv;
    facing = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const beamFragment = `
  uniform float time;
  varying vec2 beamUV;
  varying vec3 facing;
  void main() {
    float h = beamUV.y;
    float a = beamUV.x * 6.2831853;
    float rays = pow(.5 + .5 * sin(17. * a + time + 2. * sin(a * 5. - time * .55)), 8.);
    float wave = pow(.5 + .5 * cos(h * 7. - time * 2.2), 5.);
    float rim = smoothstep(0., .9, abs(normalize(facing).z));
    float opacity = (.012 + .032 * rays + .024 * wave + .14 * pow(1. - h, 4.))
      * rim * (1. - smoothstep(.72, 1., h));
    gl_FragColor = vec4(.08, .92, .88, opacity);
    #include <colorspace_fragment>
  }
`;

function Lens({
  frame: f,
  beam,
  light,
}: {
  frame: Frame;
  beam: RefObject<Group | null>;
  light: RefObject<ShaderMaterial | null>;
}) {
  const halo = useMap(
    useMemo(
      () =>
        art(256, 256, (c) => {
          const gradient = c.createRadialGradient(128, 128, 0, 128, 128, 128);
          gradient.addColorStop(0, "#65fffbea");
          gradient.addColorStop(0.25, "#00fcea69");
          gradient.addColorStop(1, "#00a9fc00");
          c.fillStyle = gradient;
          c.fillRect(0, 0, 256, 256);
        }),
      [],
    ),
  );
  return (
    <group position={[0, 0.79, -0.22]}>
      <group scale={[1.86, 1, 1]}>
        <mesh>
          <cylinderGeometry args={[0.83, 0.87, 0.1, 48]} />
          <meshBasicMaterial color="#081426" />
        </mesh>
        {[0.35, 0.54, 0.73].map((r) => (
          <mesh
            key={r}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.065, 0]}
          >
            <ringGeometry args={[r, r + 0.025, 64]} />
            <meshBasicMaterial color={r === 0.54 ? "#1083b1" : mint} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.6, 2.36]} />
        <meshBasicMaterial
          map={halo}
          transparent
          opacity={0.48}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <group ref={beam}>
        <mesh>
          <cylinderGeometry args={[f.baseWidth * 0.45, 0.67, 1, 64, 1, true]} />
          <shaderMaterial
            vertexShader={beamVertex}
            fragmentShader={beamFragment}
            ref={light}
            uniforms={{ time: { value: 0 } }}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
      <mesh position={[0, 0.11, 0]}>
        <planeGeometry args={[5.4, 1.14]} />
        <meshBasicMaterial
          map={halo}
          transparent
          opacity={0.48}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, -0.77, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[f.baseWidth * 1.55, 7]} />
        <meshBasicMaterial
          map={halo}
          transparent
          opacity={0.16}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

const sparkCount = 48;

export function Maquette({
  model,
  active,
  focused,
  walker,
  spin,
}: {
  spin: RefObject<number>;
  model: ModelView;
  active?: Cell;
  focused: boolean;
  walker: Walker | null;
}) {
  const { frame: f, step } = model;
  const surface = useMap(useMemo(() => streets(model), [model]));
  const geometry = useMemo(() => towers(model), [model]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const air = useRef<Group>(null);
  const city = useRef<Group>(null);
  const beam = useRef<Group>(null);
  const beamLight = useRef<ShaderMaterial>(null);
  const ink = useRef<MeshBasicMaterial>(null);
  const shade = useRef<MeshBasicMaterial>(null);
  const sparks = useRef<InstancedMesh>(null);
  const matrix = useMemo(() => new Matrix4(), []);
  const shadow = useMap(
    useMemo(
      () =>
        art(256, 256, (c) => {
          const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
          g.addColorStop(0, "#02172de6");
          g.addColorStop(0.55, "#060f26be");
          g.addColorStop(1, "#060f2600");
          c.fillStyle = g;
          c.fillRect(0, 0, 256, 256);
        }),
      [],
    ),
  );
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const invalidate = useThree((s) => s.invalidate);
  const lift = useRef(0);
  const skyline = useRef(Number(f.city));
  useFrame(({ clock }, dt) => {
    if (
      !air.current ||
      !city.current ||
      !beam.current ||
      !ink.current ||
      !shade.current
    )
      return;
    const advance = (value: number, on: boolean, duration: number) =>
      reduced.matches
        ? Number(on)
        : MathUtils.clamp(
            value + ((on ? 1 : -1) * Math.min(dt, 0.1)) / duration,
            0,
            1,
          );
    // At full size the projection would cut across the approach path.
    const expand = focused && !walker?.approaching;
    lift.current = advance(lift.current, expand, 0.85);
    skyline.current = advance(skyline.current, f.city, 0.42);
    if (lift.current !== Number(expand) || skyline.current !== Number(f.city))
      invalidate();
    const ease = MathUtils.smoothstep(lift.current, 0, 1);
    const turn = MathUtils.smoothstep(skyline.current, 0, 1);
    const pose = projectionPose(f.compact, turn, spin.current * ease);
    const scale = MathUtils.lerp(f.roomScale, 1, ease);
    air.current.scale.setScalar(scale);
    air.current.rotation.set(pose.tilt, pose.yaw, 0);
    air.current.position.y = pose.top;
    city.current.scale.y = f.city ? 0.04 + 0.96 * turn : 1;
    // Keep the light attached to the lens while the projection lifts and turns.
    const height = air.current.position.y / f.baseScale - 0.87;
    beam.current.scale.set(scale, height, 0.22 * scale);
    beam.current.rotation.y = pose.yaw;
    beam.current.position.y = height / 2 + 0.08;
    ink.current.opacity = MathUtils.smoothstep(lift.current, 0.5, 1);
    shade.current.opacity = ease;
    shade.current.visible = ease > 0;
    ink.current.visible = ink.current.opacity > 0;
    const time = reduced.matches ? 0 : clock.elapsedTime;
    if (beamLight.current) beamLight.current.uniforms.time.value = time;
    if (sparks.current) {
      for (let i = 0; i < sparkCount; i++) {
        const u = (i * 0.618 + time * 0.124) % 1;
        const size = 0.024 * Math.sin(Math.PI * u);
        matrix
          .makeScale(size, size, size)
          .setPosition(
            (((i * 0.7549) % 1) - 0.5) * f.width,
            0.13 + u * f.tallest,
            (((i * 0.423) % 1) - 0.5) * f.depth,
          );
        sparks.current.setMatrixAt(i, matrix);
      }
      sparks.current.instanceMatrix.needsUpdate = true;
    }
  });
  const size = Math.min(step, f.rowStep) * (f.city ? 0.835 : 0.9);
  return (
    <group position={modelAt}>
      <Heading model={model} ink={ink} />
      <mesh
        position={[0, 4, -7.25]}
        rotation={[-projectionPitch, 0, 0]}
        renderOrder={-1}
      >
        <planeGeometry args={[f.width * 3.1, 22]} />
        <meshBasicMaterial
          ref={shade}
          transparent
          depthWrite={false}
          map={shadow}
        />
      </mesh>
      <group name="maquette">
        <group scale={f.baseScale}>
          <Projector model={model} active={active} />
          <Lens frame={f} beam={beam} light={beamLight} />
        </group>
        <group ref={air}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[f.width, f.depth]} />
            <meshBasicMaterial
              map={surface}
              transparent
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
          <group ref={city}>
            <mesh geometry={geometry}>
              <meshBasicMaterial vertexColors />
            </mesh>
            {active && (
              <mesh
                name={"day-" + active.day.date}
                position={[active.x, active.height / 2, active.z]}
              >
                <boxGeometry args={[size, active.height + 0.014, size]} />
                <meshBasicMaterial color={gold} />
              </mesh>
            )}
            {f.city && focused && (
              <instancedMesh
                ref={sparks}
                args={[undefined, undefined, sparkCount]}
              >
                <boxGeometry />
                <meshBasicMaterial color={mint} />
              </instancedMesh>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}

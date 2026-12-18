import { useEffect, useMemo } from "react";
import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";
import type { Layout } from "./placement";
import { Block, Highlight } from "./shapes";
import { AudioGear, Cord, type StudioState } from "./studio";

const ink = "#101426";
const walnut = "#754346";
const books = [
  "#4c7480",
  "#eead71",
  "#913f51",
  "#f4d598",
  "#384661",
  "#469686",
  "#cf7147",
];

function art(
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

// Sunset colours in discrete bands, with two layers of lit office windows.
function skyline(night: boolean) {
  return art(640, 290, (c) => {
    let seed = 45;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const palette = night
      ? [
          "#060a24",
          "#091330",
          "#101d41",
          "#172653",
          "#293574",
          "#423f7b",
          "#624682",
          "#8e5286",
          "#b65788",
          "#d27896",
          "#d3949d",
        ]
      : [
          "#10253f",
          "#183850",
          "#255575",
          "#396783",
          "#4d809a",
          "#6893a2",
          "#97a3a6",
          "#ca9991",
          "#ef946e",
          "#ffb466",
          "#ffcf8d",
        ];
    palette.forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(0, i * 18, 640, 290);
    });
    for (let i = 0; i < 115; i++) {
      c.fillStyle = i % 3 ? "#e9fffeb0" : "#ffc494";
      c.fillRect(Math.floor(random() * 640), Math.floor(random() * 124), 1, 1);
    }
    c.fillStyle = "#ffedb7";
    c.beginPath();
    c.arc(303, night ? 113 : 141, night ? 13 : 17, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 23; i++) {
      const x = Math.floor(random() * 640),
        y = 90 + Math.floor(random() * 100);
      c.fillStyle = "#ffd1a152";
      c.fillRect(x, y, 38, 2);
      c.fillRect(x + 9, y - 2, 18, 2);
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < 640;) {
        const w = 12 + Math.floor(random() * 26),
          top = 135 + layer * 30 + Math.floor(random() * 45);
        c.fillStyle = night
          ? ["#342e60", "#211e46", "#11142f"][layer]
          : ["#476581", "#294864", "#182c46"][layer];
        c.fillRect(x, top, w, 290 - top);
        c.fillRect(x + 3, top - 5, w - 8, 5);
        if (random() > 0.5) c.fillRect(x + 5, top - 18, 1, 18);
        c.fillStyle = "#759ab227";
        c.fillRect(x, top, w * 0.28, 290 - top);
        for (let y = top + 5; y < 286; y += 6) {
          for (let col = 3; col < w - 2; col += 5) {
            const n = random();
            if (n < 0.56) continue;
            c.fillStyle = n > 0.85 ? "#ffce8a" : "#a0d1d899";
            c.fillRect(x + col, y, 2, 3);
          }
        }
        x += w + Math.floor(random() * 4);
      }
    }
  });
}

function poster() {
  return art(256, 328, (c) => {
    c.fillStyle = "#2b3fd6";
    c.fillRect(0, 0, 256, 328);
    c.fillStyle = "#fbf1db";
    c.font = "bold 52px Arial";
    c.textAlign = "center";
    c.fillText("Scryptic", 128, 63);
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.arc(
        110 + i * 36,
        172 + i * 16,
        76,
        i ? 0 : Math.PI,
        i ? Math.PI : 2 * Math.PI,
      );
      c.fill();
    }
    c.font = "bold 15px monospace";
    c.fillText("DEVELOPMENT STUDIO", 128, 303);
  });
}

function Window({
  layout,
  night,
  posterActive,
}: {
  layout: Layout;
  night: boolean;
  posterActive: boolean;
}) {
  const city = useMemo(() => skyline(night), [night]);
  const brand = useMemo(() => poster(), []);
  useEffect(() => () => city.dispose(), [city]);
  useEffect(() => () => brand.dispose(), [brand]);
  const end = layout.compact ? 1.46 : 2.52;
  return (
    <>
      <mesh position={[-5.25, 4.2, -4.13]}>
        <planeGeometry args={[24, 10.7]} />
        <meshBasicMaterial map={city} />
      </mesh>
      <Block at={[0, -3.4, -3.8]} size={[42, 8, 0.36]} color="#355268" />
      <Block at={[end + 9, 12, -3.8]} size={[18, 24, 0.36]} color="#476679" />
      <Block
        at={[layout.shelfX + 0.28, 3, 9]}
        size={[0.34, 25, 26]}
        color="#36536b"
      />
      <Block at={[end - 12, 16, -3.8]} size={[24, 16, 0.36]} color="#36536b" />
      <Block
        at={[end - 8, 0.62, -3.55]}
        size={[16, 0.23, 0.51]}
        color="#2f4155"
      />
      <Block at={[end - 8, 8, -3.65]} size={[16, 0.23, 0.35]} color={ink} />
      {[-12, -8.9, -5.32, -1.5, end].map((x) => (
        <group key={x}>
          <Block at={[x, 4.28, -3.74]} size={[0.18, 7.46, 0.27]} color={ink} />
          <Block
            at={[x + 0.09, 4.28, -3.82]}
            size={[0.065, 7.46, 0.09]}
            color="#7393a4"
          />
        </group>
      ))}
      <Block at={[end - 8, 6.8, -3.72]} size={[16, 0.15, 0.28]} color={ink} />
      <group position={layout.poster} scale={layout.compact ? 0.85 : 0.93}>
        <Block at={[0, 0, -0.075]} size={[2.45, 3.07, 0.08]} color={ink} />
        <Block at={[0, 0, -0.025]} size={[2.32, 2.94, 0.04]} color="#e2d9bf" />
        <mesh>
          <planeGeometry args={[2.14, 2.75]} />
          <meshBasicMaterial map={brand} />
        </mesh>
        {posterActive && <Highlight width={2.4} height={3.04} depth={0} />}
      </group>
    </>
  );
}

function Shelf({ layout: l }: { layout: Layout }) {
  return (
    <group position={[l.shelfX, 0, l.shelfZ]} rotation={[0, -Math.PI / 2, 0]}>
      {[2.46, 4.42, 6.31].map((y) => (
        <Block
          key={y}
          at={[0.5, y, 0.6]}
          size={[6.4, 0.16, 1.31]}
          color={walnut}
        />
      ))}
      {[-2.62, 3.62].map((x) => (
        <Block
          key={x}
          at={[x, 4.38, 0.6]}
          size={[0.16, 3.92, 1.31]}
          color={walnut}
        />
      ))}
      {[-2.28, -1.95, -1.6, -1.28, 1.68, 2.01, 2.37, 2.7, 3.08].map((x, i) => (
        <Book key={x} x={x} y={2.54} n={i} />
      ))}
      <group position={[1.21, 3.24, 0.55]} rotation={[0, 0, -0.21]}>
        <Block at={[0, 0, 0]} size={[0.3, 1.4, 0.84]} color="#738795" />
      </group>
      {Array.from({ length: 8 }, (_, i) => (
        <Book key={i} x={0.74 + i * 0.36} y={4.5} n={i + 4} />
      ))}
      <group position={[-1.02, 4.51, 0.69]} scale={0.48}>
        <Plant />
      </group>
    </group>
  );
}

function Book({ n, x, y }: { n: number; x: number; y: number }) {
  const h = 1.14 + ((n * 7) % 5) * 0.119;
  return (
    <group position={[x, y, 0.59 + (n % 3) * 0.05]}>
      <Block
        at={[0, h / 2, 0]}
        size={[0.31, h, 0.88]}
        color={books[n % books.length]}
      />
      <Block
        at={[0, h, 0.01]}
        size={[0.21, 0.012, 0.74]}
        color="#efdbb8"
        radius={0}
      />
      <Block
        at={[0, h - 0.24, 0.45]}
        size={[0.24, n % 2 ? 0.07 : 0.15, 0.02]}
        color="#f5d49d"
        radius={0}
      />
    </group>
  );
}

function Plant() {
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

function Desk({ layout: l }: { layout: Layout }) {
  const right = l.shelfX + 0.11;
  const front = l.compact ? 8.24 : 6.92;
  const middle = (front - 3.6) / 2;
  const x = (right - 7.78) / 2;
  return (
    <>
      <Block
        at={[x, -0.21, middle]}
        size={[right + 7.78, 0.42, front + 3.6]}
        color="#91514a"
      />
      <Block
        at={[x, -0.43, middle]}
        size={[right + 7.67, 0.08, front + 3.52]}
        color="#392538"
      />
      <Block
        at={[x, -0.26, front]}
        size={[right + 7.66, 0.09, 0.034]}
        color="#c27757"
      />
      {[-6.3, right - 1.7].map((side) => (
        <group key={side} position={[side, -2.84, front - 2.32]}>
          <Block at={[0, 0, 0]} size={[2.63, 4.75, 4.1]} color="#563043" />
          {[-1.54, 0, 1.54].map((y) => (
            <group key={y} position={[0, y, 2.08]}>
              <Block at={[0, 0, 0]} size={[2.48, 1.46, 0.18]} color="#703b44" />
              <Block
                at={[0, 0.17, 0.14]}
                size={[0.83, 0.135, 0.19]}
                color="#242238"
              />
            </group>
          ))}
        </group>
      ))}
      <Block at={[0, -5.4, 0]} size={[60, 0.4, 60]} color="#21344e" />
      <group
        position={l.compact ? [-6.32, 0, 0.73] : [-6.69, 0, -1.49]}
        scale={l.compact ? 0.86 : 1.02}
      >
        <Plant />
      </group>
    </>
  );
}

export function Room({
  layout,
  studio,
}: {
  layout: Layout;
  studio: StudioState;
}) {
  return (
    <>
      <Window
        layout={layout}
        night={studio.night}
        posterActive={studio.posterActive}
      />
      <Desk layout={layout} />
      <Shelf layout={layout} />
      <AudioGear layout={layout} studio={studio} />
      <Cord
        points={[
          [-1.44, 0.16, 0.06],
          [-1.49, 0.057, 1.21],
          [-0.77, 0.057, 1.59],
          [layout.deck[0], 0.13, layout.deck[2]],
        ]}
      />
    </>
  );
}

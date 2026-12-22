import { useEffect, useMemo } from "react";
import { Maquette } from "./maquette";
import { City } from "./city";
import type { Layout } from "./placement";
import { back, floor, right, studioWindow } from "./views";
import { Interior } from "./interior";
import { art, Block, Plant } from "./shapes";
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

function Window({ studio, layout }: { studio: StudioState; layout: Layout }) {
  const brand = useMemo(() => poster(), []);
  useEffect(() => () => brand.dispose(), [brand]);
  const { left, end, paneWidth } = studioWindow(layout);
  const sill = 0.6,
    top = 13;
  const mid = (left + end) / 2;
  const wall = "#303451";
  return (
    <>
      <City
        night={studio.night}
        active={studio.view === "window"}
        fx={studio.fx}
      />
      <mesh name="window" position={[mid, (sill + top) / 2, back - 0.05]}>
        <planeGeometry args={[end - left, top - sill]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Block
        at={[-17, (floor + sill) / 2, back - 0.2]}
        size={[96, sill - floor, 0.4]}
        color={wall}
      />
      <Block
        at={[-17, top + 17, back - 0.2]}
        size={[96, 34, 0.4]}
        color={wall}
      />
      <Block
        at={[(end + right) / 2, (top + sill) / 2, back - 0.2]}
        size={[right - end, top - sill, 0.4]}
        color={wall}
      />
      <Block
        at={[left - 20, (top + sill) / 2, back - 0.2]}
        size={[40, top - sill, 0.4]}
        color={wall}
      />
      <Block
        at={[right + 0.2, 16, back + 34]}
        size={[0.4, 44, 68]}
        color="#343050"
      />
      <Block
        at={[-17, floor + 0.25, back + 0.07]}
        size={[96, 0.5, 0.14]}
        color="#44273b"
      />
      <Block
        at={[right - 0.07, floor + 0.25, back + 34]}
        size={[0.14, 0.5, 68]}
        color="#44273b"
      />
      {[sill, top].map((y) => (
        <Block
          key={y}
          at={[mid, y, back + 0.12]}
          size={[end - left + 0.55, 0.28, 0.64]}
          color="#27304b"
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => {
        const base = i === 2 || i === 3 ? 11.44 : sill;
        return (
          <group
            key={i}
            position={[left + paneWidth * i, (base + top) / 2, back]}
          >
            <Block at={[0, 0, 0]} size={[0.26, top - base, 0.42]} color={ink} />
            <Block
              at={[0.12, 0, 0.13]}
              size={[0.04, top - base, 0.16]}
              color="#7393a4"
            />
          </group>
        );
      })}
      <Block
        at={[mid, 11.44, back]}
        size={[end - left, 0.16, 0.32]}
        color={ink}
      />
      <Block
        at={[mid, 11.36, back + 0.16]}
        size={[end - left, 0.03, 0.04]}
        color="#87636e"
      />
      <Block
        at={[mid, sill, back + 0.54]}
        size={[end - left + 0.62, 0.18, 1.32]}
        color="#493343"
      />
      <group
        name="poster"
        position={layout.poster}
        scale={layout.compact ? 0.85 : 0.93}
      >
        <Block at={[0, 0, -0.075]} size={[2.45, 3.07, 0.08]} color={ink} />
        <Block at={[0, 0, -0.025]} size={[2.32, 2.94, 0.04]} color="#e2d9bf" />
        <mesh>
          <planeGeometry args={[2.14, 2.75]} />
          <meshBasicMaterial map={brand} />
        </mesh>
      </group>
    </>
  );
}

function Shelf({ layout: l }: { layout: Layout }) {
  return (
    <group position={[l.shelfX, 0, l.shelfZ]} rotation={[0, -Math.PI / 2, 0]}>
      <Block at={[0.5, 3.19, -0.02]} size={[6.4, 6.39, 0.16]} color="#512f3a" />
      {[-2.55, 3.55].map((x) => (
        <Block
          key={x}
          at={[x, 1.19, 0.55]}
          size={[0.22, 2.38, 1.2]}
          color={walnut}
        />
      ))}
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

function Desk({ layout: l }: { layout: Layout }) {
  const right = l.shelfX + 0.11;
  const front = l.compact ? 8.85 : 7.95;
  const middle = (front + back) / 2;
  const x = (right - 7.78) / 2;
  return (
    <>
      <Block
        at={[x, -0.21, middle]}
        size={[right + 7.78, 0.42, front - back]}
        color="#91514a"
      />
      <Block
        at={[x, -0.43, middle]}
        size={[right + 7.67, 0.08, front - back - 0.08]}
        color="#392538"
      />
      <Block
        at={[x, -0.26, front]}
        size={[right + 7.66, 0.09, 0.034]}
        color="#c27757"
      />
      {[-6.3, right - 1.7].map((side) => (
        <group key={side} position={[side, (floor - 0.47) / 2, front - 2.32]}>
          <Block
            at={[0, 0, back - front + 3.1]}
            size={[0.55, -floor - 0.47, 0.55]}
            color="#563043"
          />
          <Block
            at={[0, 0, 0]}
            size={[2.63, -floor - 0.47, 4.1]}
            color="#563043"
          />
          {[-1.54, 0, 1.54].map((y) => (
            <group key={y} position={[0, y, 2.14]}>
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
      <Window studio={studio} layout={layout} />
      <Maquette
        focused={studio.view === "activity"}
        walker={studio.walker}
        model={studio.model}
        spin={studio.spin}
        active={
          studio.model.cells.find(
            (cell) => studio.highlight === "day-" + cell.day.date,
          ) ?? studio.selectedDay
        }
      />
      <Interior studio={studio} layout={layout} />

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

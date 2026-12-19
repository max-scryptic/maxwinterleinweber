import { useEffect, useLayoutEffect, useMemo } from "react";
import { LinearFilter } from "three";
import { BLOCK, CURRENT, gbp, short, START, TARGET } from "@/lib/piano-goal";
import { art, Block } from "./shapes";
import { magnetPoint, pianoBoard } from "./views";
import type { Layout } from "./placement";

const ink = "#182e4c",
  green = "#007760",
  red = "#b6362b",
  blue = "#2157a6";
const font = (size: number) => "700 " + size + "px Kalam, sans-serif";

// A little keyboard in the corner, drawn in dry-wipe pen.
function keys(c: CanvasRenderingContext2D) {
  c.save();
  c.translate(923, 48);
  c.rotate(0.085);
  c.strokeStyle = c.fillStyle = ink;
  c.lineWidth = 6;
  c.strokeRect(0, 0, 210, 93);
  for (let i = 1; i < 7; i++) {
    const x = i * 30;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 1, 92);
    c.stroke();
    if (i !== 3) c.fillRect(x - 9, -1, 18, 54 + (i % 3));
  }
  c.restore();
}

function drawing() {
  const map = art(1200, 600, (c) => {
    const enamel = c.createLinearGradient(0, 0, 360, 600);
    enamel.addColorStop(0, "#e3e4dc");
    enamel.addColorStop(0.35, "#fffdf1");
    enamel.addColorStop(1, "#e3e9e2");
    c.fillStyle = enamel;
    c.fillRect(0, 0, 1200, 600);
    c.fillStyle = "#264e8c22";
    for (let x = 24; x < 1200; x += 32)
      for (let y = 24; y < 600; y += 32) c.fillRect(x, y, 3, 3);
    c.lineCap = "round";
    c.fillStyle = ink;
    c.font = font(97);
    c.fillText("Steinway Model D", 65, 126, 820);
    c.strokeStyle = blue;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(69, 154);
    c.quadraticCurveTo(395, 134, 830, 152);
    c.stroke();
    keys(c);
    c.fillStyle = ink;
    c.font = font(53);
    c.fillText("Goal", 675, 224);
    c.fillStyle = green;
    c.font = font(87);
    c.fillText(gbp.format(TARGET), 670, 319, 450);
    // Baseline and ticks are aligned with the magnet's full travel.
    const count = (TARGET - START) / BLOCK;
    const x = (i: number) => 96 + (1008 * i) / count;
    for (let i = 0; i < count; i++) {
      c.fillStyle = i * BLOCK + START < 0 ? red : green;
      c.fillRect(x(i), 385, x(i + 1) - x(i) - 3, 22);
    }
    c.font = font(52);
    c.textAlign = "center";
    for (const n of [START, 0, TARGET]) {
      c.fillStyle = ink;
      const at = x((n - START) / BLOCK);
      c.fillRect(at - 3, 367, 6, 58);
      c.fillText(short(n), at, 485, 171);
    }
    c.fillStyle = blue;
    c.font = font(47);
    c.fillText(
      "Drag magnet to build   ·   Drag piano to rotate",
      600,
      564,
      1060,
    );
  });
  map.magFilter = LinearFilter;
  return map;
}

// Only repaint the balance while dragging, reusing the same GPU texture.
function balance() {
  const texture = art(560, 174, () => {});
  texture.magFilter = LinearFilter;
  const c = texture.image.getContext("2d")!;
  function update(preview: number | null) {
    const amount = preview ?? CURRENT;
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.fillStyle = preview === null ? ink : blue;
    c.font = font(53);
    c.fillText(preview === null ? "Current balance" : "Preview", 6, 52);
    c.fillStyle = amount < 0 ? red : green;
    c.font = font(87);
    c.fillText(gbp.format(amount), 4, 147, 540);
    texture.needsUpdate = true;
  }
  return { texture, update };
}

export function SavingsBoard({
  layout,
  preview,
}: {
  layout: Layout;
  preview: number | null;
}) {
  const { center, width, height } = pianoBoard(layout);
  const map = useMemo(() => drawing(), []);
  const value = useMemo(() => balance(), []);
  useLayoutEffect(() => value.update(preview), [preview, value]);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => value.texture.dispose(), [value]);
  const fraction = ((preview ?? CURRENT) - START) / (TARGET - START);
  return (
    <group name="savings-board">
      <group position={center}>
        <Block
          at={[0, 0, -0.23]}
          size={[width + 0.42, height + 0.42, 0.35]}
          color="#343349"
          radius={0.13}
        />
        <Block
          at={[0, 0, -0.09]}
          size={[width + 0.34, height + 0.34, 0.15]}
          color="#bcb7a7"
          radius={0.07}
        />
        <mesh>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial map={map} />
        </mesh>
        <mesh position={[-0.215 * width, 0.0683 * height, 0.008]}>
          <planeGeometry args={[(width * 560) / 1200, (height * 174) / 600]} />
          <meshBasicMaterial map={value.texture} transparent />
        </mesh>
        {[-1, 1].flatMap((x) =>
          [-1, 1].map((y) => (
            <Block
              key={x + "," + y}
              at={[x * (width / 2 - 0.085), y * (height / 2 - 0.085), 0]}
              size={[0.57, 0.57, 0.23]}
              radius={0.1}
              color="#26273b"
            />
          )),
        )}
        <group position={[0, -height / 2 - 0.17, 0.18]}>
          <Block
            at={[0, 0, 0]}
            size={[width * 0.72, 0.12, 0.71]}
            color="#88888d"
            radius={0.05}
          />
          {[ink, red, green].map((color, i) => (
            <group
              key={color}
              position={[-3 + i * 1.58, 0.16, 0.08]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <mesh>
                <cylinderGeometry args={[0.1, 0.1, 1.38, 12]} />
                <meshStandardMaterial color="#faf5d7" />
              </mesh>
              <mesh position={[0, 0.48, 0]}>
                <cylinderGeometry args={[0.115, 0.115, 0.48, 12]} />
                <meshStandardMaterial color={color} />
              </mesh>
            </group>
          ))}
          <Block
            at={[3.3, 0.2, 0.07]}
            size={[1.55, 0.28, 0.55]}
            radius={0.08}
            color="#234176"
          />
        </group>
      </group>
      <group
        name="savings-magnet"
        position={magnetPoint(layout, fraction)}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <mesh position={[0, -0.12, 0]} castShadow>
          <cylinderGeometry args={[0.61, 0.61, 0.21, 32]} />
          <meshStandardMaterial color="#473039" />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.51, 0.57, 0.2, 32]} />
          <meshStandardMaterial color="#ff882e" />
        </mesh>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.045, 32]} />
          <meshBasicMaterial color="#ffbb40" />
        </mesh>
      </group>
    </group>
  );
}

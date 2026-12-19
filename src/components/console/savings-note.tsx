import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Euler,
  Group,
  LinearFilter,
  MathUtils,
  Quaternion,
  Vector3,
} from "three";
import { BLOCK, CURRENT, gbp, short, START, TARGET } from "@/lib/piano-goal";
import { art } from "./shapes";
import {
  grandYaw,
  scorePoint,
  scoreTilt,
  savingsFrame,
  note,
  type View,
} from "./views";
import type { Layout } from "./placement";

const ink = "#182e4c",
  green = "#007760",
  red = "#b6362b",
  blue = "#2157a6";
const font = (size: number) => "700 " + size + "px Kalam, sans-serif";

// A little keyboard in the corner, sketched in ink.
function keys(c: CanvasRenderingContext2D) {
  c.save();
  c.translate(906, 72);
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
  const map = art(1200, 728, (c) => {
    const paper = c.createLinearGradient(0, 0, 145, 720);
    paper.addColorStop(0, "#f9cf75");
    paper.addColorStop(0.14, "#ffe39a");
    paper.addColorStop(0.9, "#ffedb3");
    paper.addColorStop(1, "#f8d991");
    c.fillStyle = paper;
    c.fillRect(0, 0, 1200, 728);
    c.fillStyle = "#66839250";
    for (let y = 196; y < 728; y += 68) c.fillRect(0, y, 1200, 2);
    c.fillStyle = "#bd342f55";
    c.fillRect(56, 0, 2, 728);
    c.lineCap = "round";
    c.fillStyle = ink;
    c.font = font(108);
    c.fillText("Piano fund", 95, 145);
    c.strokeStyle = red;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(98, 169);
    c.quadraticCurveTo(340, 145, 602, 167);
    c.stroke();
    keys(c);
    c.fillStyle = ink;
    c.font = font(54);
    c.fillText("Steinway Model D", 678, 258, 445);
    c.fillStyle = green;
    c.font = font(90);
    c.fillText(gbp.format(TARGET), 675, 359, 470);
    const count = (TARGET - START) / BLOCK;
    const x = (i: number) => 96 + (1008 * i) / count;
    for (let i = 0; i < count; i++) {
      c.fillStyle = i * BLOCK + START < 0 ? red : green;
      c.fillRect(x(i), 455, x(i + 1) - x(i) - 4, 22);
    }
    c.textAlign = "center";
    c.font = font(51);
    for (const n of [START, 0, TARGET]) {
      c.fillStyle = ink;
      const at = x((n - START) / BLOCK);
      c.fillRect(at - 3, 438, 6, 56);
      c.fillText(short(n), at, 549, 165);
    }
    c.fillStyle = blue;
    c.font = font(51);
    c.fillText("Drag along the line to build the piano", 600, 662, 1020);
    // A turned-up corner and the shadow under it.
    c.beginPath();
    c.moveTo(1088, 728);
    c.lineTo(1200, 616);
    c.lineTo(1200, 728);
    c.closePath();
    c.save();
    c.clip();
    c.clearRect(0, 0, 1200, 728);
    c.restore();
    c.fillStyle = "#e5b254";
    c.beginPath();
    c.moveTo(1088, 728);
    c.lineTo(1200, 616);
    c.lineTo(1095, 622);
    c.fill();
    c.fillStyle = "#fff3c1";
    c.beginPath();
    c.moveTo(1088, 728);
    c.lineTo(1200, 616);
    c.lineTo(1095, 633);
    c.fill();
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

// The note starts tucked into the right page. Slide it across the binding
// when reading that page, or lift it towards the lens to inspect the figures.
const resting = new Quaternion().setFromEuler(
  new Euler(-scoreTilt, grandYaw, note.rotation, "YXZ"),
);
const tilt = new Vector3(0, 0, 1);
const depth = 0.09;

export function SavingsNote({
  layout,
  view,
  preview,
}: {
  layout: Layout;
  view: View;
  preview: number | null;
}) {
  const map = useMemo(() => drawing(), []);
  const value = useMemo(() => balance(), []);
  useLayoutEffect(() => value.update(preview), [preview, value]);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => value.texture.dispose(), [value]);
  const fraction = ((preview ?? CURRENT) - START) / (TARGET - START);
  const group = useRef<Group>(null);
  const lifted = useRef(0);
  const slid = useRef(0);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const frame = savingsFrame(layout);
  const raised = useMemo(() => new Vector3(), []);
  const rotation = useMemo(() => new Quaternion(), []);
  const roll = useMemo(
    () => new Quaternion().setFromAxisAngle(tilt, frame.rotation),
    [frame.rotation],
  );
  useFrame(({ camera, invalidate }, delta) => {
    const sheet = group.current;
    if (!sheet) return;
    const dt = reduced.matches ? 1 : Math.min(delta, 0.09) / 0.85;
    lifted.current = MathUtils.clamp(
      lifted.current + (view === "savings" ? dt : -dt),
      0,
      1,
    );
    slid.current = MathUtils.clamp(
      slid.current + (view === "page-2" ? dt : -dt),
      0,
      1,
    );
    const t = MathUtils.smoothstep(lifted.current, 0, 1);
    const slide = MathUtils.smoothstep(slid.current, 0, 1);
    sheet.position.set(
      ...scorePoint(
        note.x * (1 - 2 * slide),
        note.y,
        depth + 0.16 * Math.sin(slide * Math.PI),
      ),
    );
    sheet.quaternion.copy(resting);
    sheet.scale.setScalar(note.width);
    if (t > 0) {
      // Stay in front of the character even when orbiting the piano.
      raised
        .set(
          (frame.x - layout.width / 2) / camera.zoom,
          (layout.height / 2 - frame.y) / camera.zoom,
          -12,
        )
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      sheet.position.lerp(raised, t);
      rotation.copy(camera.quaternion).multiply(roll);
      sheet.quaternion.slerp(rotation, t);
      sheet.scale.setScalar(
        MathUtils.lerp(note.width, frame.width / camera.zoom, t),
      );
    }
    if ((t > 0 && t < 1) || (slide > 0 && slide < 1)) invalidate();
  });

  return (
    <group ref={group} name="financial-note">
      <mesh position={[0.009, -0.014, -0.009]}>
        <planeGeometry args={[1, 1 / note.aspect]} />
        <meshBasicMaterial
          map={map}
          color="#301d15"
          transparent
          opacity={0.24}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <planeGeometry args={[1, 1 / note.aspect]} />
        {/* Cut out the folded corner in the opaque pass. Camera motion can
            otherwise sort the balance ahead of its own sheet. */}
        <meshBasicMaterial map={map} alphaTest={0.5} />
      </mesh>
      <mesh position={[-0.19, 0.059, 0.002]}>
        <planeGeometry args={[560 / 1200, 174 / 1200]} />
        <meshBasicMaterial map={value.texture} transparent depthWrite={false} />
      </mesh>
      <group
        name="savings-marker"
        position={[(fraction - 0.5) * 0.84, -0.14 / note.aspect, 0.004]}
      >
        <mesh>
          <circleGeometry args={[0.033, 32]} />
          <meshBasicMaterial color="#fff6d7" />
        </mesh>
        <mesh position={[0, 0, 0.001]}>
          <ringGeometry args={[0.018, 0.031, 32]} />
          <meshBasicMaterial color={red} />
        </mesh>
      </group>
    </group>
  );
}

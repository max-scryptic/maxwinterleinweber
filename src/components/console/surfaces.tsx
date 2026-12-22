import { useEffect, useMemo } from "react";
import { art } from "./shapes";
import { back, floor, grandAt, grandYaw } from "./views";

function boards() {
  return art(1536, 1024, (c) => {
    let seed = 18;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = "#422636";
    c.fillRect(0, 0, 1536, 1024);
    for (let y = 0; y < 1024; y += 16) {
      for (let x = -Math.floor(rand() * 136); x < 1536; x += 136) {
        c.fillStyle = ["#a75846", "#a95c50", "#97504b", "#aa6052", "#995046"][
          Math.floor(rand() * 5)
        ];
        c.fillRect(x, y, 135, 15);
        c.fillStyle = "#ffbb7c44";
        c.fillRect(x, y, 134, 1);
        for (let i = 0; i < 12; i++) {
          c.fillStyle = i % 2 ? "#ffc28d16" : "#50203318";
          c.fillRect(
            x + Math.floor(rand() * 90),
            y + Math.floor(rand() * 15),
            Math.floor(rand() * 40),
            1,
          );
        }
      }
    }
    const shadow = c.createLinearGradient(0, 0, 0, 540);
    shadow.addColorStop(0, "#170d24cb");
    shadow.addColorStop(0.34, "#240f4200");
    shadow.addColorStop(1, "#090c2ba6");
    c.fillStyle = shadow;
    c.fillRect(0, 0, 1536, 1024);
  });
}
function carpet() {
  return art(400, 512, (c) => {
    c.fillStyle = "#823148";
    c.fillRect(0, 0, 400, 512);
    for (const [i, v] of [3, 7, 12, 24, 28, 32].entries()) {
      c.strokeStyle = i % 2 ? "#d4865a" : "#402336";
      c.lineWidth = i % 2 ? 2 : 4;
      c.strokeRect(v, v, 400 - 2 * v, 512 - 2 * v);
    }
    function diamond(x: number, y: number, r: number, color: string) {
      c.fillStyle = color;
      for (let j = -r; j <= r; j++) {
        const w = r - Math.abs(j);
        c.fillRect(x - w, y + j, 2 * w + 1, 1);
      }
    }
    for (let j = 0; j < 32; j++) {
      for (let i = 0; i < 25; i++) {
        const x = i * 16 + 8,
          y = j * 16 + 8;
        if (i === 1 || i === 23 || j === 1 || j === 30)
          diamond(x, y, 4, "#f6c188");
        else if (i > 1 && i < 23 && j > 1 && j < 30 && (i + j) % 2 === 0) {
          diamond(x, y, 6, "#ad4b4a");
          diamond(x, y, 3, "#55233b");
        }
      }
    }
    for (const y of [112, 256, 400]) {
      diamond(200, y, 74, "#da8657");
      diamond(200, y, 69, "#49233d");
      diamond(200, y, 56, "#a0364c");
      diamond(200, y, 24, "#de9e68");
    }
  });
}
// Short, soft shadows anchor the feet and wheels between the pixels of the
// directional shadow map. Each patch moves with its parent in world space.
export function Contact({ width, depth }: { width: number; depth: number }) {
  const shade = useMemo(
    () =>
      art(64, 64, (ctx) => {
        const radial = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
        radial.addColorStop(0, "#0a081cdc");
        radial.addColorStop(1, "#0a081c00");
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, 64, 64);
      }),
    [],
  );
  useEffect(() => () => shade.dispose(), [shade]);
  return (
    <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial transparent depthWrite={false} map={shade} />
    </mesh>
  );
}

export function Floor() {
  const wood = useMemo(() => boards(), []),
    rug = useMemo(() => carpet(), []);
  useEffect(
    () => () => {
      wood.dispose();
      rug.dispose();
    },
    [wood, rug],
  );
  return (
    <>
      <mesh
        receiveShadow
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-17, floor, back + 32]}
      >
        <planeGeometry args={[96, 64]} />
        <meshStandardMaterial map={wood} roughness={0.56} />
      </mesh>
      <group position={grandAt} rotation={[0, grandYaw, 0]}>
        <mesh
          receiveShadow
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, -5.95]}
        >
          <planeGeometry args={[13.9, 23.7]} />
          <meshStandardMaterial map={rug} />
        </mesh>
      </group>
    </>
  );
}

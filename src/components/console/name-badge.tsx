import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Group, MathUtils, TextureLoader } from "three";
import portrait from "@/assets/max.png";
import { art, Block } from "./shapes";
import type { Layout } from "./placement";
import {
  badgeAspect,
  badgePin,
  badgeWidth,
  profilePosition,
  profileWidth,
} from "./views";

function front() {
  return art(500, 320, (c) => {
    c.beginPath();
    c.roundRect(0, 0, 500, 320, 24);
    c.clip();
    c.fillStyle = "#e85439";
    c.fillRect(0, 0, 500, 320);
    c.fillStyle = "#fff6de";
    c.fillRect(0, 91, 500, 201);
    c.textAlign = "center";
    c.font = "bold 54px Arial,sans-serif";
    c.fillText("H E L L O", 250, 71);
    c.fillStyle = "#17315b";
    c.font = "italic bold 172px Georgia,serif";
    c.translate(250, 243);
    c.rotate(-0.06);
    c.fillText("Max", 0, 0);
  });
}

function reverse(photo: HTMLImageElement) {
  return art(1000, 640, (c) => {
    c.beginPath();
    c.roundRect(0, 0, 1000, 640, 48);
    c.clip();
    const paper = c.createLinearGradient(0, 0, 1000, 640);
    paper.addColorStop(0, "#fff8e3");
    paper.addColorStop(0.54, "#ffefd0");
    paper.addColorStop(1, "#ecd4ab");
    c.fillStyle = paper;
    c.fillRect(0, 0, 1000, 640);
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = i % 2 ? "#69301c10" : "#ffffff50";
      c.fillRect((i * 187) % 999, (i * i * 31) % 639, 2, 2);
    }
    c.fillStyle = "#e85439";
    c.fillRect(0, 0, 1000, 18);
    c.fillStyle = "#335289";
    c.font = "italic 46px Georgia,serif";
    c.fillText("Hey, I’m", 56, 90);
    c.fillStyle = "#262237";
    c.font = "bold 70px Georgia,serif";
    c.fillText("Max", 52, 166);
    c.fillText("Winter-Leinweber", 52, 238, 610);
    c.strokeStyle = "#cd5940";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(52, 266);
    c.quadraticCurveTo(380, 246, 660, 260);
    c.stroke();
    c.font = "500 46px Arial,sans-serif";
    for (const [i, line] of [
      "Indie hacker, former",
      "electronic music producer,",
      "occasional YouTuber.",
    ].entries())
      c.fillText(line, 56, 338 + i * 62, 617);
    c.strokeStyle = "#917a60";
    c.lineWidth = 2;
    c.setLineDash([11, 9]);
    c.beginPath();
    c.moveTo(0, 507);
    c.lineTo(1000, 507);
    for (const x of [400, 600]) {
      c.moveTo(x, 507);
      c.lineTo(x, 640);
    }
    c.stroke();
    c.fillStyle = "#244982";
    c.font = "bold 48px monospace";
    c.textAlign = "center";
    for (const [label, x] of [
      ["LinkedIn ↗", 200],
      ["X ↗", 500],
      ["Instagram ↗", 800],
    ] as const)
      c.fillText(label, x, 591);
    c.translate(823, 256);
    c.rotate(0.06);
    c.fillStyle = "#78522b45";
    c.fillRect(-133, -160, 275, 340);
    c.fillStyle = "#fffdfa";
    c.fillRect(-138, -170, 275, 340);
    c.fillStyle = "#88a3be";
    c.fillRect(-126, -158, 251, 251);
    c.drawImage(photo, -126, -158, 251, 251);
    c.fillStyle = "#234881";
    c.font = "bold 34px monospace";
    c.fillText("View scans ↗", 0, 142);
    c.fillStyle = "#efc577c9";
    c.rotate(-0.13);
    c.fillRect(-51, -188, 135, 42);
  });
}

export function NameBadge({
  layout,
  open,
  inspecting,
  visible,
}: {
  layout: Layout;
  open: boolean;
  inspecting: boolean;
  visible: boolean;
}) {
  const face = useLoader(TextureLoader, portrait.src);
  const name = useMemo(() => front(), []);
  const profile = useMemo(
    () => reverse(face.image as HTMLImageElement),
    [face],
  );
  useEffect(
    () => () => {
      name.dispose();
      profile.dispose();
    },
    [name, profile],
  );
  const group = useRef<Group>(null);
  const time = useRef(0);
  const lowered = useRef(0);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const target = profilePosition(layout);
  useFrame(({ invalidate }, delta) => {
    const badge = group.current;
    if (!badge) return;
    const t = (time.current = reduced.matches
      ? Number(open)
      : MathUtils.clamp(
          time.current + (Math.min(delta, 0.09) * (open ? 1 : -1)) / 0.8,
          0,
          1,
        ));
    // Lower the open badge out of the lens while inspecting the scans.
    const away = (lowered.current = reduced.matches
      ? Number(inspecting)
      : MathUtils.clamp(
          lowered.current +
            ((inspecting ? 1 : -1) * Math.min(delta, 0.09)) / 0.46,
          0,
          1,
        ));
    // Pull clear of the shirt before turning, then settle beside the portrait.
    const lift = MathUtils.smoothstep(t, 0.08, 1);
    const turn = MathUtils.smoothstep(t, 0.16, 0.96);
    badge.position.set(
      MathUtils.lerp(badgePin[0], target[0], lift),
      MathUtils.lerp(badgePin[1], target[1], lift) +
        0.35 * Math.sin(Math.PI * t) -
        13 * MathUtils.smoothstep(away, 0, 1),
      MathUtils.lerp(badgePin[2], target[2], MathUtils.smoothstep(t, 0, 0.54)),
    );
    badge.scale.setScalar(
      MathUtils.lerp(
        badgeWidth,
        profileWidth,
        MathUtils.smoothstep(t, 0.24, 1),
      ),
    );
    badge.rotation.set(
      0.095 * (1 - turn),
      MathUtils.lerp(-0.03, -Math.PI, turn),
      -0.05 * (1 - turn),
    );
    if ((t > 0 && t < 1) || (away > 0 && away < 1)) invalidate();
  });
  return (
    <group visible={visible}>
      <group ref={group} name="badge">
        <Block
          at={[0, 0, 0]}
          size={[1.025, 1 / badgeAspect + 0.025, 0.052]}
          radius={0.026}
          color="#313143"
        />
        <mesh position={[0, 0, 0.027]}>
          <planeGeometry args={[1, 1 / badgeAspect]} />
          <meshBasicMaterial map={name} transparent />
        </mesh>
        <mesh position={[0, 0, -0.027]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1, 1 / badgeAspect]} />
          <meshBasicMaterial map={profile} transparent />
        </mesh>
      </group>
      <group
        visible={!inspecting}
        position={badgePin}
        rotation={[0.095, -0.03, -0.05]}
        scale={badgeWidth}
      >
        <Block
          at={[0, 0.374, 0]}
          size={[0.155, 0.158, 0.045]}
          color="#4a4550"
        />
        <Block
          at={[0, 0.427, 0]}
          size={[0.184, 0.064, 0.063]}
          color="#cca46c"
        />
        <Block
          at={[0, 0.31, 0.036]}
          size={[0.196, 0.055, 0.04]}
          color="#ebc58f"
        />
      </group>
    </group>
  );
}

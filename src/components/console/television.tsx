import { useEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { TextureLoader } from "three";
import { channels } from "@/lib/channels";
import { art, Block } from "./shapes";
import { Contact } from "./surfaces";
import { Cord } from "./studio";
import { standbyGlass, stationArt } from "./tv-art";
import {
  television,
  tvGlass,
  tvKeys,
  tvKeyY,
  tvKeyHeight,
  type TvState,
} from "./views";

const trim = "#151425";
const avatars = channels.map((channel) => channel.avatar.src);

function Key({
  button,
  pressed,
  mode,
}: {
  button: (typeof tvKeys)[number];
  pressed: string | null;
  mode: TvState["mode"];
}) {
  const { x, id, width } = button;
  const name = "tv-" + id;
  const exit = id === "channel" && mode === "watching";
  const inactive = mode === "off" && id !== "power";
  const map = useMemo(
    () =>
      art(384, 144, (c) => {
        c.scale(1.5, 1.5);
        c.font = "bold 47px monospace";
        c.textAlign = "center";
        c.fillStyle = id === "power" ? "#fff3d6" : "#151528";
        if (id === "channel")
          c.fillText(exit ? "← Exit" : "YouTube ↗", 128, 65, 239);
        else if (id === "power") {
          c.scale(256 / 96, 1);
          c.lineWidth = 7;
          c.strokeStyle = "#fff2da";
          c.beginPath();
          c.arc(48, 50, 28, -1, Math.PI + 1);
          c.moveTo(48, 12);
          c.lineTo(48, 49);
          c.stroke();
        } else {
          if (id === "next") {
            c.translate(256, 0);
            c.scale(-1, 1);
          }
          c.fillRect(72, 20, 13, 56);
          c.beginPath();
          c.moveTo(90, 48);
          c.lineTo(175, 19);
          c.lineTo(175, 77);
          c.fill();
        }
      }),
    [id, exit],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[x, tvKeyY, 0]}>
      <Block
        at={[0, 0, 0.027]}
        size={[width + 0.07, tvKeyHeight + 0.07, 0.088]}
        color={trim}
        radius={0.04}
      />
      <group
        name={name}
        position={[
          0,
          pressed === name ? -0.025 : 0,
          pressed === name ? -0.082 : 0,
        ]}
      >
        <Block
          at={[0, 0, 0.108]}
          size={[width, tvKeyHeight, 0.144]}
          radius={0.05}
          color={
            id === "power"
              ? "#ff593e"
              : inactive
                ? "#9d9086"
                : exit
                  ? "#85e4e8"
                  : "#eadfc6"
          }
        />
        <mesh position={[0, 0, 0.182]}>
          <planeGeometry args={[width * 0.94, tvKeyHeight * 0.9]} />
          <meshBasicMaterial map={map} transparent />
        </mesh>
      </group>
    </group>
  );
}

function Cabinet() {
  const wood = "#844c3a";
  return (
    <group position={[0, -2.32, -1.95]}>
      <group position={[0, -3.58, 0]}>
        <Contact width={8.4} depth={6.9} />
      </group>
      <Block
        at={[0, -0.13, 0]}
        size={[7.04, 0.26, 4.45]}
        radius={0.06}
        color="#ba7447"
      />
      <Block at={[0, -2.94, 0]} size={[6.72, 0.24, 4.18]} color={wood} />
      <Block at={[0, -1.55, -1.95]} size={[6.5, 2.68, 0.15]} color="#25192b" />
      {[-1, 1].map((d) => (
        <group key={d}>
          <Block
            at={[d * 3.24, -1.54, 0]}
            size={[0.21, 2.6, 4.18]}
            color={wood}
          />
          {[-1.56, 1.56].map((z) => (
            <Block
              key={z}
              at={[d * 2.91, -3.32, z]}
              size={[0.3, 0.52, 0.4]}
              color="#271929"
            />
          ))}
        </group>
      ))}
      <Block at={[-0.82, -1.55, 0]} size={[0.21, 2.6, 4.18]} color={wood} />
      {Array.from({ length: 8 }, (_, i) => (
        <Block
          key={i}
          at={[-2.96 + 0.246 * i, -1.66, 0.65 + (i % 3) * 0.08]}
          size={[0.23, 2.32, 2.33]}
          color={["#372943", "#ffc375", "#3f6470", "#e7784e"][i % 4]}
        />
      ))}
      <Block at={[1.2, -1.47, 0]} size={[3.85, 0.16, 4.1]} color={wood} />
      {[-0.97, -2.33].map((y, i) => (
        <group key={y} position={[1.2, y, 1.93]}>
          <Block
            at={[0, 0, -1.12]}
            size={[3.52, 0.83, 2.25]}
            color={i ? "#352d42" : "#232437"}
            radius={0.07}
          />
          <Block
            at={[-0.42, 0.04, 0.02]}
            size={[1.9, 0.27, 0.055]}
            color="#100e1d"
          />
          {[-0.22, 0.04, 0.3].map((x, j) => (
            <mesh key={j} position={[x + 1, 0, 0.048]}>
              <circleGeometry args={[0.068, 10]} />
              <meshBasicMaterial color={j === 0 ? "#ff744d" : "#7c8097"} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function Television({
  index,
  pressed,
  mode,
}: {
  index: number;
  pressed: string | null;
  mode: TvState["mode"];
}) {
  const portrait = useLoader(TextureLoader, avatars)[index]
    .image as HTMLImageElement;
  const off = mode === "off";
  const station = useMemo(
    () => (off ? standbyGlass() : stationArt(index, portrait)),
    [off, index, portrait],
  );
  useEffect(() => () => station.dispose(), [station]);
  return (
    <group position={television.at} rotation={[0, television.yaw, 0]}>
      <Cabinet />
      <Cord
        points={[
          [-2.8, 0.3, -3],
          [-3.81, -1.3, -3.1],
          [-3.96, -5.6, -2.62],
          [-4, -5.82, -2],
          [-3, -5.85, -1.5],
          [-2.7, -5.85, -5],
        ]}
      />
      <pointLight
        position={[0, 1, 5]}
        intensity={off ? 12 : 58}
        distance={10}
        color="#ffdfa9"
      />
      <group name="tv">
        <Block
          at={[0, 0, -2.14]}
          size={[5.55, 3.71, 3.38]}
          radius={0.24}
          color="#332f3e"
        />
        <Block
          at={[0, 0, -0.88]}
          size={[6.4, 4.4, 1.76]}
          radius={0.19}
          color="#ebd4af"
        />
        <Block at={[0, 0, -1.54]} size={[6.42, 4.36, 0.06]} color={trim} />
        <Block
          at={[0, 2.24, -1.88]}
          size={[1.15, 0.18, 0.74]}
          radius={0.08}
          color={trim}
        />
        {[-1, 1].map((d) => (
          <group key={d}>
            <Block
              at={[d * 2.33, -2.26, -1.55]}
              size={[0.6, 0.12, 2.42]}
              color={trim}
            />
            <group
              position={[d * 0.22, 2.29, -1.88]}
              rotation={[0, 0, d * -0.73]}
            >
              <Block
                at={[0, 1, 0]}
                size={[0.052, 2.05, 0.052]}
                color="#e6c589"
              />
              <Block
                at={[0, 0.27, 0]}
                size={[0.102, 0.6, 0.102]}
                color={trim}
              />
              <mesh position={[0, 2.06, 0]}>
                <sphereGeometry args={[0.082, 8, 6]} />
                <meshStandardMaterial color={trim} />
              </mesh>
            </group>
            {Array.from({ length: 10 }, (_, i) => (
              <Block
                key={i}
                at={[d * 2.775, 0.4, -1.95 - i * 0.151]}
                size={[0.022, 1.23, 0.073]}
                color={trim}
              />
            ))}
          </group>
        ))}
        <group position={[0, tvGlass.y, 0]}>
          <Block
            at={[0, 0, 0.004]}
            size={[6.04, 3.5, 0.14]}
            radius={0.07}
            color="#664737"
          />
          <Block
            at={[0, 0, 0.089]}
            size={[5.91, 3.39, 0.18]}
            radius={0.09}
            color={trim}
          />
          <mesh position={[0, 0, 0.181]}>
            <planeGeometry args={[tvGlass.width, tvGlass.height]} />
            <meshBasicMaterial map={station} transparent />
          </mesh>
        </group>
        {Array.from({ length: 10 }, (_, i) => (
          <Block
            key={i}
            at={[-2.81 + i * 0.096, tvKeyY, 0.01]}
            size={[0.048, tvKeyHeight, 0.02]}
            color={trim}
          />
        ))}
        <mesh position={[1.95, tvKeyY, 0.025]}>
          <circleGeometry args={[0.052, 10]} />
          <meshBasicMaterial color={off ? "#ff4725" : "#73ffc9"} />
        </mesh>
        {tvKeys.map((button) => (
          <Key key={button.id} button={button} mode={mode} pressed={pressed} />
        ))}
      </group>
    </group>
  );
}

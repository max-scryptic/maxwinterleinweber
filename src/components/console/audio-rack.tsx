import { useMemo, useEffect } from "react";
import { Block, art } from "./shapes";
import type { StudioState } from "./studio";
import { cdPanel, transports } from "./views";

function KeyMark({ id }: { id: string }) {
  const texture = useMemo(
    () =>
      art(96, 96, (c) => {
        c.fillStyle = "#19182a";
        c.translate(48, 48);
        if (id === "pause") {
          c.fillRect(-24, -31, 17, 62);
          c.fillRect(7, -31, 17, 62);
          return;
        }
        if (id === "previous") c.rotate(Math.PI);
        if (id === "eject") c.rotate(-Math.PI / 2);
        if (id !== "play") {
          c.fillRect(17, -33, 11, 66);
          c.translate(-11, 0);
        }
        c.beginPath();
        c.moveTo(-22, -34);
        c.lineTo(id === "play" ? 34 : 19, 0);
        c.lineTo(-22, 34);
        c.fill();
      }),
    [id],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, 0, 0.073]}>
      <planeGeometry args={[0.21, 0.21]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

export function AudioRack({ studio }: { studio: StudioState }) {
  const { track, readyTrack, playing, failed, tracks } = studio;
  const status = failed
    ? "ERROR"
    : track === null
      ? "NO DISC"
      : track !== readyTrack
        ? "READING"
        : playing
          ? "PLAY"
          : "PAUSE";
  const title = track === null ? "EUTONIX" : tracks[track].title;
  const display = useMemo(
    () =>
      art(320, 104, (c) => {
        c.fillStyle = "#0b1725";
        c.fillRect(0, 0, 320, 104);
        c.fillStyle = "#78fddb";
        c.font = "bold 29px monospace";
        c.fillText(
          (track === null ? "CD" : String(track + 1).padStart(2, "0")) +
            "  " +
            status,
          12,
          36,
        );
        c.fillStyle = "#d2fff4";
        c.font = "bold 34px monospace";
        c.fillText(title, 12, 84, 296);
        for (let i = 0; i < 8; i++) {
          c.fillStyle =
            i < (playing ? 6 : 1) ? (i < 5 ? "#8affc3" : "#ffb054") : "#25454a";
          c.fillRect(225 + i * 10, 14, 7, 23);
        }
        c.fillStyle = "#0002";
        for (let i = 0; i < 104; i += 4) c.fillRect(0, i, 320, 1);
      }),
    [title, track, status, playing],
  );
  useEffect(() => () => display.dispose(), [display]);
  return (
    <>
      <Block
        at={[0, 0.285, 0]}
        size={[4.94, 0.57, 2.47]}
        color="#232339"
        radius={0.065}
      />
      <Block at={[0, 0.29, 1.24]} size={[4.76, 0.47, 0.06]} color="#423952" />
      <group position={[-1.33, 0.32, 1.31]}>
        <Block at={[0, 0, 0]} size={[1.91, 0.36, 0.09]} color="#14162c" />
        <Block at={[0, 0, 0.05]} size={[1.83, 0.16, 0.02]} color="#080818" />
        <mesh position={[0, 0.082, 0.067]}>
          <boxGeometry args={[1.79, 0.037, 0.01]} />
          <meshBasicMaterial
            color={readyTrack !== null ? "#61ffb4" : "#89bcee"}
          />
        </mesh>
      </group>
      <Block
        at={[0.116, 0.29, 1.28]}
        size={[0.98, 0.384, 0.06]}
        color="#161423"
      />
      <mesh position={[0.116, 0.29, 1.315]}>
        <planeGeometry args={[0.92, 0.315]} />
        <meshBasicMaterial map={display} />
      </mesh>
      {transports.map(({ id, x }) => {
        const name = "cd-" + id;
        return (
          <group key={id} position={[x, cdPanel.y, cdPanel.z - 0.135]}>
            <Block at={[0, 0, 0]} size={[0.395, 0.358, 0.04]} color="#151326" />
            <group
              name={name}
              position={[0, 0, studio.pressed === name ? 0.03 : 0.065]}
            >
              <Block
                at={[0, 0, 0]}
                size={[0.35, 0.3, 0.14]}
                color={id === "play" ? "#ffad77" : "#e2dbcb"}
                radius={0.027}
              />
              <KeyMark id={id === "play" && playing ? "pause" : id} />
            </group>
          </group>
        );
      })}
    </>
  );
}

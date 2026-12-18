"use client";

import {
  ArrowUpRight,
  Eject,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { StudioLoader } from "../scene-loader";
import Scene from "./scene";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { projects, sticker } from "./projects";
import type { Track } from "@/lib/music";
import {
  arrangement,
  cartTarget,
  target,
  keyTarget,
  discPosition,
} from "./placement";
import styles from "./console.module.css";

type Stage = "idle" | "loading" | "playing" | "ejecting";

function Screen({ index, eject }: { index: number; eject: () => void }) {
  const project = projects[index];
  const [live, setLive] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        eject();
      }}
      className={styles.monitor}
      aria-label={project.name + " monitor"}
    >
      <nav>
        <strong>{project.name}</strong>
        <button onClick={() => setLive(!live)}>
          {live ? "Preview" : "Live site"}
        </button>
        <a href={project.url} target="_blank" rel="noopener noreferrer">
          Open site <ArrowUpRight size={16} />
        </a>
        <button autoFocus onClick={eject} className={styles.eject}>
          <Eject size={15} /> Eject
        </button>
      </nav>
      <div className={styles.glass}>
        <iframe
          title={project.name}
          src={project.url}
          hidden={!live}
          allowFullScreen
        />
        {!live &&
          (project.image ? (
            <Image
              src={project.image}
              alt={project.name + " website preview"}
              fill
              style={{ objectFit: "contain" }}
              unoptimized
            />
          ) : (
            <div
              className={styles.poster}
              style={{ backgroundColor: project.color }}
            >
              <span
                style={{ backgroundImage: "url(" + sticker(index) + ")" }}
              />
              <h2>{project.name}</h2>
              {project.description}
            </div>
          ))}
      </div>
    </dialog>
  );
}

export function Console({
  pixelFont,
  tracks,
}: {
  pixelFont: string;
  tracks: Track[];
}) {
  const [night, setNight] = useState(false);
  const [gear, setGear] = useState<{ name: string; label: string } | null>(
    null,
  );
  function highlight(element: HTMLElement) {
    setGear({
      name: element.dataset.object ?? "",
      label: element.ariaLabel ?? "",
    });
  }
  const [light, setLight] = useState(true);
  const [note, setNote] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const rack = useRef<HTMLButtonElement>(null);
  const controls = useRef<HTMLDialogElement>(null);
  function openPlayer() {
    setGear(null);
    controls.current?.showModal();
  }
  const release = useRef<number | undefined>(undefined);

  const [index, select] = useState(0);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(true);
  const [stage, setStage] = useState<Stage>("idle");
  const [fontReady, setFontReady] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const machine = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [layout, setLayout] = useState(() => arrangement(1, 1));
  const [hover, setHover] = useState<number | null>(null);
  const busy = stage !== "idle";
  const inserted = stage === "loading" || stage === "playing";

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setLayout(arrangement(contentRect.width, contentRect.height));
    });
    observer.observe(machine.current!);
    let active = true;
    const media = player.current!;
    document.fonts
      .load("16px " + pixelFont.split(",")[0])
      .catch(() => undefined)
      .then(() => {
        if (active) setFontReady(true);
      });
    return () => {
      active = false;
      media.pause();
      observer.disconnect();
      window.clearTimeout(release.current);
      void audio.current?.close();
    };
  }, [pixelFont]);

  function ejectDisc() {
    player.current?.pause();
    player.current?.removeAttribute("src");
    player.current?.load();
    controls.current?.close();
    setGear(null);
    setTrack(null);
    setFailed(false);
  }

  function music(step = 0, disc?: number) {
    const media = player.current;
    if (!media || !tracks.length) return;
    if (disc === undefined && !step && !media.paused) {
      media.pause();
      return;
    }
    const next = disc ?? ((track ?? 0) + step + tracks.length) % tracks.length;
    if (!sound) {
      setSound(true);
      media.muted = false;
    }
    setFailed(false);
    if (!media.src || next !== track) media.src = tracks[next].src;
    setTrack(next);
    void media.play().catch((error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
  }

  function playKey(i: number) {
    window.clearTimeout(release.current);
    setNote(i);
    release.current = window.setTimeout(() => setNote(null), 350);
    if (!sound || !window.AudioContext) return;
    const ctx = (audio.current ??= new AudioContext());
    void ctx.resume();
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = "triangle";
    osc.frequency.value =
      261.63 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][i] / 12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.25, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  function click(loading: boolean) {
    if (!sound || !window.AudioContext) return;
    const ctx = (audio.current ??= new AudioContext());
    void ctx.resume();
    const now = ctx.currentTime;
    const notes = loading ? [140, 76, 523, 784] : [392, 262, 85];
    notes.forEach((pitch, i) => {
      const time = now + (loading ? [0, 1.11, 1.19, 1.3] : [0, 0.08, 0.82])[i];
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = pitch;
      osc.type = "square";
      gain.gain.setValueAtTime(0.035, time);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        time + (pitch < 200 ? 0.062 : 0.22),
      );
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.24);
    });
  }

  // Keep the 3D camera and the canvas expansion on the same timeline.
  function zoom(amount: number) {
    const canvas = machine.current;
    const viewport = canvas?.parentElement;
    const stage = viewport?.parentElement;
    if (!canvas || !viewport || !stage) return;
    if (!amount) {
      viewport.style.removeProperty("position");
      canvas.style.transform = "";
      canvas.style.inset = "";
      return;
    }
    // Clip the growing scene to the viewport, independent of the document's
    // scroll area. Otherwise mobile browsers can zoom out to fit the canvas.
    const box = stage.getBoundingClientRect();
    viewport.style.setProperty("position", "fixed");
    canvas.style.inset = `${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px`;
    const x = (innerWidth - box.width) / 2 - box.left;
    const y = (innerHeight - box.height) / 2 - box.top;
    const scale = Math.max(innerWidth / box.width, innerHeight / box.height);
    canvas.style.transform =
      "translate(" +
      x * amount +
      "px," +
      y * amount +
      "px) scale(" +
      (1 + (scale - 1) * amount) +
      ")";
  }

  function rest() {
    zoom(0);
    setStage("idle");
    requestAnimationFrame(() =>
      buttons.current[index]?.focus({ preventScroll: true }),
    );
  }

  function toggle(next = index) {
    if (!busy) {
      setGear(null);
      select(next);
      setHover(null);
    }
    if (stage !== "idle" && stage !== "playing") return;
    const instant = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (instant && busy) rest();
    else setStage(busy ? "ejecting" : instant ? "playing" : "loading");
    click(!busy);
  }

  function advance(step: number) {
    const current = buttons.current.findIndex(
      (button) => button === document.activeElement,
    );
    const next =
      ((current < 0 ? (hover ?? index) : current) + step + projects.length) %
      projects.length;
    buttons.current[next]?.focus();
  }

  return (
    <div className={styles.room} data-busy={busy}>
      {!ready && <StudioLoader />}
      <div className={styles.header} inert={busy}>
        {ready && track !== null ? (
          <button
            className={styles.nowPlaying}
            aria-label="Open music controls"
            aria-haspopup="dialog"
            data-object="player"
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch") highlight(event.currentTarget);
            }}
            onPointerLeave={() => setGear(null)}
            onClick={openPlayer}
          >
            {playing ? <Play size={14} /> : <Pause size={14} />}
            <span style={{ fontFamily: pixelFont }}>{tracks[track].title}</span>
            <SlidersHorizontal size={16} />
          </button>
        ) : (
          <span style={{ fontFamily: pixelFont }}>
            {ready &&
              (tracks.length ? "Pick a cartridge or CD" : "Pick a cartridge")}
          </span>
        )}
        <button
          aria-label="Sound"
          aria-pressed={sound}
          onClick={() => {
            if (sound) player.current?.pause();
            setSound(!sound);
          }}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />} Sound{" "}
          {sound ? "on" : "off"}
        </button>
      </div>
      <div className={styles.stage}>
        <div className={styles.viewport}>
          <div
            ref={machine}
            className={styles.machine}
            aria-hidden="true"
            style={{ visibility: ready ? "visible" : "hidden" }}
          >
            {fontReady && (
              <Scene
                studio={{
                  night,
                  light,
                  playing,
                  note,
                  highlight: gear?.name ?? null,
                  track,
                  tracks,
                }}
                layout={layout}
                hover={hover}
                onZoom={zoom}
                onReady={setReady}
                index={index}
                inserted={inserted}
                font={pixelFont}
                onDock={() => setStage("playing")}
                onRest={rest}
              />
            )}
          </div>
        </div>
        <section
          className={styles.targets}
          onKeyDown={(e) => {
            if (busy || e.metaKey || e.altKey || e.ctrlKey) return;
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              advance(e.key === "ArrowRight" ? 1 : -1);
            }
          }}
          aria-label="Choose a cartridge"
        >
          {projects.map((item, i) => {
            return (
              <button
                key={item.name}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                aria-label={item.name}
                disabled={busy || !ready}
                onPointerEnter={(e) => {
                  if (!busy && e.pointerType !== "touch") setHover(i);
                }}
                onPointerLeave={() => setHover(null)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) setHover(i);
                }}
                onBlur={() => setHover(null)}
                onClick={() => toggle(i)}
                style={cartTarget(layout, layout.places[i])}
              />
            );
          })}
        </section>
        <audio
          ref={player}
          muted={!sound}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => music(1)}
        />
        {ready && !busy && (
          <>
            <section
              aria-label="Studio"
              className={styles.gear}
              onPointerOver={(e) => {
                if (e.pointerType !== "touch")
                  highlight(e.target as HTMLElement);
              }}
              onPointerOut={() => setGear(null)}
              onFocus={(e) => {
                if (e.target.matches(":focus-visible")) highlight(e.target);
              }}
              onBlur={() => setGear(null)}
            >
              <button
                data-object="window"
                aria-label={night ? "Sunset" : "Night sky"}
                style={target(
                  layout,
                  layout.windowPane,
                  layout.compact ? 4.7 : 5.3,
                  layout.compact ? 2.3 : 2.7,
                  -0.25,
                )}
                onClick={() => {
                  setNight(!night);
                  setGear(null);
                }}
              />
              <a
                href="https://www.scryptic.co.uk"
                target="_blank"
                rel="noopener noreferrer"
                data-object="poster"
                aria-label="Visit Scryptic"
                style={target(layout, layout.poster, 1.88, 2.19, -0.27)}
              />
              <button
                data-object="lamp"
                aria-label="Desk lamp"
                aria-pressed={light}
                onClick={() => setLight(!light)}
                style={target(layout, layout.lamp, 1.7, 1.92)}
              />
              {tracks.map((song, i) =>
                track === i ? null : (
                  <button
                    key={song.src}
                    data-object={`disc-${i}`}
                    aria-label={"Play CD: " + song.title}
                    style={target(layout, discPosition(layout, i), 1.67, 1.02)}
                    onClick={(e) => {
                      if (e.currentTarget.matches(":focus-visible"))
                        rack.current?.focus({ preventScroll: true });
                      else setGear(null);
                      music(0, i);
                    }}
                  />
                ),
              )}
              {!!tracks.length && (
                <button
                  ref={rack}
                  data-object="player"
                  aria-label="CD player"
                  aria-haspopup="dialog"
                  onClick={openPlayer}
                  style={target(
                    layout,
                    [layout.monitor[0], layout.drive[1], layout.drive[2]],
                    4.85 * Math.cos(layout.azimuth),
                    0.7,
                    -Math.atan(
                      Math.tan(layout.azimuth) * Math.sin(layout.pitch),
                    ),
                  )}
                />
              )}
              {["C", "D", "E", "F", "G", "A", "B", "High C"].map((name, i) => (
                <button
                  key={name}
                  data-object={`key-${i}`}
                  aria-label={"Play " + name}
                  onClick={() => playKey(i)}
                  style={keyTarget(layout, i)}
                />
              ))}
            </section>
            <output className={styles.status}>
              {hover !== null
                ? projects[hover].name
                : failed
                  ? "Audio unavailable"
                  : gear?.label}
            </output>
          </>
        )}
      </div>
      <dialog
        ref={controls}
        aria-label="CD player"
        className={styles.player}
        onClick={(event) => {
          if (event.target === event.currentTarget) controls.current?.close();
        }}
      >
        <div className={styles.faceplate}>
          <div className={styles.brand}>
            <strong style={{ fontFamily: pixelFont }}>Eutonix</strong>
            <span>CD Player</span>
            <button
              aria-label="Close player"
              onClick={() => controls.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <div className={styles.slot} data-loaded={track !== null} />
          <div className={styles.readout} aria-live="polite">
            <small>
              {track === null
                ? "No disc"
                : `Track ${String(track + 1).padStart(2, "0")} / ${String(tracks.length).padStart(2, "0")} · ${playing ? "Playing" : "Paused"}`}
            </small>
            <strong style={{ fontFamily: pixelFont }}>
              {failed
                ? "Audio unavailable"
                : track === null
                  ? "Pick a CD on the desk"
                  : tracks[track].title}
            </strong>
          </div>
          <div className={styles.transport}>
            <button
              disabled={track === null}
              aria-label="Previous track"
              onClick={() => music(-1)}
            >
              <SkipBack /> Previous
            </button>
            <button
              disabled={track === null}
              aria-label={playing ? "Pause music" : "Play music"}
              onClick={() => music()}
            >
              {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
            </button>
            <button
              disabled={track === null}
              aria-label="Next track"
              onClick={() => music(1)}
            >
              <SkipForward /> Next
            </button>
            <button
              disabled={track === null}
              aria-label="Eject CD"
              onClick={ejectDisc}
            >
              <Eject /> Eject
            </button>
          </div>
        </div>
      </dialog>
      {stage === "playing" && <Screen index={index} eject={() => toggle()} />}
    </div>
  );
}

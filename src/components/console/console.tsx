"use client";

import { ArrowUpRight, Eject, Volume2, VolumeX } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { projects, sticker } from "./projects";
import type { Track } from "@/lib/music";
import { arrangement, cartTarget, target, keyTarget } from "./placement";
import styles from "./console.module.css";

const posterLabel = "Visit Scryptic";
const Scene = dynamic(() => import("./scene"), { ssr: false });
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
  const [hint, setHint] = useState("");
  const [light, setLight] = useState(true);
  const [note, setNote] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState(0);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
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
    // The studio and the Creative section share a page. Starting either
    // player should silence the other one.
    const media = player.current!;
    function onPlay(event: Event) {
      if (event.target === media)
        document.querySelector<HTMLAudioElement>("#music audio")?.pause();
      else if (event.target instanceof HTMLAudioElement) media.pause();
    }
    document.addEventListener("play", onPlay, true);
    document.fonts
      .load("16px " + pixelFont.split(",")[0])
      .catch(() => undefined)
      .then(() => {
        if (active) setFontReady(true);
      });
    return () => {
      active = false;
      document.removeEventListener("play", onPlay, true);
      media.pause();
      observer.disconnect();
      window.clearTimeout(release.current);
      void audio.current?.close();
    };
  }, [pixelFont]);

  function music(step = 0) {
    const media = player.current;
    if (!media || !tracks.length) return;
    if (!step && !media.paused) {
      media.pause();
      setHint("");
      return;
    }
    setHint("");
    const next = (track + step + tracks.length) % tracks.length;
    if (!sound) {
      setSound(true);
      media.muted = false;
    }
    setFailed(false);
    if (!media.src || step) media.src = tracks[next].src;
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
      setHint("");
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
      <div className={styles.header} inert={busy}>
        <span style={{ fontFamily: pixelFont }}>
          {ready ? "Pick a cartridge" : "Loading studio…"}
        </span>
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
                  posterActive: hint === posterLabel,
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
                  setHint((e.target as HTMLElement).ariaLabel ?? "");
              }}
              onPointerOut={() => setHint("")}
              onFocus={(e) => {
                if (e.target.matches(":focus-visible"))
                  setHint(e.target.ariaLabel ?? "");
              }}
              onBlur={() => setHint("")}
            >
              <button
                aria-label={night ? "Sunset" : "Night sky"}
                style={target(
                  layout,
                  layout.windowPane,
                  layout.compact ? 4.7 : 5.3,
                  layout.compact ? 2.3 : 2.7,
                  -0.25,
                )}
                onClick={() => setNight(!night)}
              />
              <a
                href="https://www.scryptic.co.uk"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={posterLabel}
                style={target(layout, layout.poster, 1.88, 2.19, -0.27)}
              />
              <button
                aria-label="Desk lamp"
                aria-pressed={light}
                onClick={() => setLight(!light)}
                style={target(layout, layout.lamp, 1.7, 1.92)}
              />
              {!!tracks.length && (
                <>
                  <button
                    aria-label={playing ? "Pause music" : "Play music"}
                    onClick={() => music()}
                    style={target(layout, layout.speaker, 1.6, 2.24)}
                  />
                  <button
                    aria-label="Next track"
                    onClick={() => music(1)}
                    style={target(
                      layout,
                      layout.mixer,
                      layout.compact ? 1.85 : 2.79,
                      layout.compact ? 1.06 : 1.39,
                      -0.12,
                    )}
                  />
                  <button
                    aria-label="Previous track"
                    onClick={() => music(-1)}
                    style={target(layout, layout.headphones, 2.18, 1.35)}
                  />
                </>
              )}
              {["C", "D", "E", "F", "G", "A", "B", "High C"].map((name, i) => (
                <button
                  key={name}
                  aria-label={"Play " + name}
                  onClick={() => playKey(i)}
                  style={keyTarget(layout, i)}
                />
              ))}
            </section>
            <output className={styles.status}>
              {hover !== null
                ? projects[hover].name
                : hint ||
                  (failed
                    ? "Audio unavailable"
                    : playing
                      ? "♫  " + tracks[track].title
                      : "")}
            </output>
          </>
        )}
      </div>
      {stage === "playing" && <Screen index={index} eject={() => toggle()} />}
    </div>
  );
}

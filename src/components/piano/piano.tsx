"use client";

import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Piano,
  RotateCcw,
  Rotate3D,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import grandPiano from "@/assets/goals/grand-piano.jpg";
import { PhotoModelSwitch, type Mode } from "@/components/photo-model-switch";
import type { createScene } from "./scene";
import { Sampler } from "./sampler";

const steps = [
  "Wireframe",
  "Frame & soundboard",
  "Plate & strings",
  "Keyboard & action",
  "Lacquered case",
  "Lid & hinges",
  "Concert grand",
];
const shortcuts = "awsedftgyhujk";
const pitchNames = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
];
const noteName = (note: number) =>
  pitchNames[note % 12] + (Math.floor(note / 12) - 1);
const round =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-black/10 bg-white/50 transition hover:bg-white disabled:cursor-default disabled:opacity-30";
const pill =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/70 px-4 text-sm font-medium shadow-xs hover:bg-white disabled:cursor-default disabled:opacity-40";

type Scene = Awaited<ReturnType<typeof createScene>>;

type Goal = { current: number; start: number; target: number };

function prefetch() {
  void import("./scene").catch(() => {
    // The viewer handles loading errors if the visitor chooses 3D.
  });
}

export function GrandPiano(goal: Goal) {
  const [mode, setMode] = useState<Mode>("photo");
  const [unavailable, setUnavailable] = useState(false);

  function choose(next: Mode) {
    setUnavailable(false);
    setMode(next);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {mode === "model" ? (
        <InteractivePiano
          {...goal}
          onUnavailable={() => {
            setUnavailable(true);
            setMode("photo");
          }}
        />
      ) : (
        <Image
          src={grandPiano}
          alt="A black grand piano with its lid open, and a piano bench"
          sizes="(min-width: 768px) 36rem, 100vw"
          className="w-full rounded-[0.25rem] border border-border"
        />
      )}
      {unavailable && (
        <p className="text-sm text-muted-foreground" role="status">
          The 3D piano could not load. Showing the photo instead.
        </p>
      )}
      <PhotoModelSwitch
        label="Piano"
        mode={mode}
        choose={choose}
        prefetch={prefetch}
      />
    </div>
  );
}

function InteractivePiano({
  current,
  start,
  target,
  onUnavailable,
}: Goal & { onUnavailable: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const sampler = useRef<Sampler | null>(null);
  const [ready, setReady] = useState(false);
  const fallback = useEffectEvent(onUnavailable);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState(true);
  const [first, setFirst] = useState(60);
  const [play, setPlay] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [lastNote, setLastNote] = useState("");
  const shortcutsForOctave = first === 21 ? "awsdrftghujik" : shortcuts;
  const thresholds = [start, 0, 50000, 100000, 150000, 200000, target];
  const earned = thresholds.filter((value) => current >= value).length - 1;
  const stage = preview ?? 6;
  const active = useRef(new Map<string, number>());
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    moved: boolean;
    lid: boolean;
  } | null>(null);

  const onWindowBlur = useEffectEvent(silence);

  useEffect(() => {
    const element = canvas.current!;
    let cancelled = false;
    import("./scene")
      .then(async ({ createScene }) => {
        if (cancelled) return;
        const instance = await createScene(element);
        if (cancelled) {
          instance.dispose();
          return;
        }
        scene.current = instance;
        sampler.current = new Sampler(() => setAudioError(true));
        setReady(true);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Piano unavailable", error);
        fallback();
      });
    const voices = active.current;
    const fullscreen = () =>
      setFull(document.fullscreenElement === container.current);
    document.addEventListener("fullscreenchange", fullscreen);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      cancelled = true;
      document.removeEventListener("fullscreenchange", fullscreen);
      window.removeEventListener("blur", onWindowBlur);
      voices.clear();
      scene.current?.dispose();
      sampler.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (ready)
      scene.current?.setView({
        stage,
        lid: open,
        firstKey: play ? first : null,
      });
  }, [ready, stage, open, first, play]);

  function release(id: string) {
    const midi = active.current.get(id);
    if (!midi) return;
    active.current.delete(id);
    if (Array.from(active.current.values()).includes(midi)) return;
    scene.current?.press(midi, false);
    sampler.current?.release(midi);
  }

  function silence() {
    sampler.current?.stop();
    for (const id of active.current.keys()) release(id);
    drag.current = null;
  }

  function press(id: string, midi: number) {
    if (active.current.get(id) === midi) return;
    release(id);
    active.current.set(id, midi);
    setLastNote(noteName(midi));
    scene.current?.press(midi, true);
    if (!muted) {
      setAudioError(false);
      void sampler.current?.play(midi);
    }
  }

  function changeOctave(next: number) {
    silence();
    setLastNote("");
    setFirst(next);
    if (!muted) sampler.current?.warm(next);
  }

  function showStage(next: number | null) {
    silence();
    setPlay(false);
    setOpen(true);
    setPreview(next);
  }

  return (
    <div
      ref={container}
      role="group"
      aria-label="Interactive grand piano"
      className="relative flex w-full flex-col overflow-hidden rounded-lg border border-black/10 bg-[#f5f2ec] text-[#231f1a] fullscreen:h-screen fullscreen:w-screen fullscreen:justify-center"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) silence();
      }}
      onKeyDown={(e) => {
        if (!ready || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === "Escape" && play) {
          silence();
          setPlay(false);
          return;
        }
        if (stage < 3 || e.target instanceof HTMLInputElement) return;
        const index = shortcutsForOctave.indexOf(e.key.toLowerCase());
        if (index < 0) return;
        e.preventDefault();
        if (!e.repeat) press(e.code, first + index);
      }}
      onKeyUp={(e) => release(e.code)}
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
        <div>
          <div className="font-mono text-[10px] font-medium uppercase tracking-[.21em] text-[#856735]">
            Steinway &amp; Sons
          </div>
          <h3 className="mt-1 font-serif text-[clamp(20px,5.8vw,28px)] leading-none sm:text-[34px]">
            Model D <em className="text-[#796f61]">Concert Grand</em>
          </h3>
        </div>
        <div className="flex gap-1.5">
          <button
            className={round}
            aria-label={muted ? "Unmute piano" : "Mute piano"}
            onClick={() => {
              silence();
              setMuted(!muted);
            }}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          {ready && document.fullscreenEnabled && (
            <button
              className={round}
              aria-label={full ? "Exit full screen" : "Full screen"}
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : container.current?.requestFullscreen()
              }
            >
              {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          )}
        </div>
      </div>

      <div
        className={`relative my-2 bg-[radial-gradient(ellipse_at_center,#fffdf8,transparent_72%)] ${full ? (play ? "aspect-[1.38] w-full max-w-[calc((100dvh-12rem)*1.38)] self-center" : "min-h-0 flex-1") : "aspect-[1.26] sm:aspect-[1.38]"}`}
      >
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label={`Grand piano. Drag to rotate, tap the keys or play ${shortcutsForOctave.toUpperCase().split("").join(" ")}.`}
          className={`absolute inset-0 size-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-700 ${play ? "touch-none cursor-pointer" : "touch-pan-y cursor-grab active:cursor-grabbing"}`}
          onPointerDown={(e) => {
            if (!ready || e.button !== 0) return;
            const { pointerId, clientX: x, clientY: y } = e;
            e.currentTarget.focus({ preventScroll: true });
            e.currentTarget.setPointerCapture(pointerId);
            const hit = scene.current?.hit(x, y);
            if (hit && hit !== "lid") press(String(pointerId), hit);
            else if (!play)
              drag.current = {
                id: pointerId,
                x,
                y,
                moved: false,
                lid: hit === "lid",
              };
          }}
          onPointerMove={(e) => {
            const { pointerId, clientX: x, clientY: y } = e;
            const pointer = drag.current;
            if (pointer?.id === pointerId) {
              const dx = x - pointer.x,
                dy = y - pointer.y;
              if (!pointer.moved && Math.hypot(dx, dy) < 4) return;
              scene.current?.drag(dx, dy);
              drag.current = { ...pointer, x, y, moved: true };
            } else if (e.currentTarget.hasPointerCapture(pointerId)) {
              const hit = scene.current?.hit(x, y);
              if (hit && hit !== "lid") press(String(pointerId), hit);
              else release(String(pointerId));
            }
          }}
          onPointerUp={(e) => {
            if (
              drag.current?.id === e.pointerId &&
              !drag.current.moved &&
              drag.current.lid
            )
              setOpen(!open);
            release(String(e.pointerId));
          }}
          onLostPointerCapture={(e) => {
            release(String(e.pointerId));
            if (drag.current?.id === e.pointerId) drag.current = null;
          }}
        />
        {!ready && (
          <div className="absolute inset-0 grid place-items-center font-serif text-xl text-[#796f61]">
            Loading piano…
          </div>
        )}
        {play &&
          Array.from(shortcutsForOctave, (letter, i) => {
            const note = first + i;
            const black = noteName(note).includes("♯");
            const whites = Array.from(
              { length: i },
              (_, j) => first + j,
            ).filter((n) => !noteName(n).includes("♯")).length;
            return (
              <kbd
                key={letter}
                aria-hidden="true"
                className={`pointer-events-none absolute -translate-x-1/2 font-mono text-sm uppercase ${black ? "top-[23%] text-neutral-300" : "bottom-[13%] text-neutral-600"}`}
                style={{ left: `${(whites + (black ? 0 : 0.5)) * 12.5}%` }}
              >
                {letter}
              </kbd>
            );
          })}
        {play && lastNote && (
          <output className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 font-mono text-sm text-white">
            {lastNote}
          </output>
        )}
      </div>

      <div className="flex flex-col items-center gap-3 px-3 pb-4">
        {play ? (
          <>
            <div className="flex items-center gap-2">
              <button
                aria-label="Lower octave"
                className={round}
                disabled={first === 21}
                onClick={() => changeOctave(Math.max(21, first - 12))}
              >
                <ChevronLeft size={17} />
              </button>
              <span className="w-20 text-center font-mono text-sm">
                {noteName(first)} - {noteName(first + 12)}
              </span>
              <button
                aria-label="Higher octave"
                className={round}
                disabled={first === 96}
                onClick={() => changeOctave(first === 21 ? 24 : first + 12)}
              >
                <ChevronRight size={17} />
              </button>
              <button
                className={pill}
                onClick={() => {
                  silence();
                  setPlay(false);
                }}
              >
                <X size={15} /> Done
              </button>
            </div>
            <p className="text-xs text-[#73695b]">
              Tap a key or use the letters shown
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center gap-2">
              <button
                disabled={!ready}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#241f18] px-5 text-sm font-medium text-[#fff9ec] shadow-sm hover:bg-black disabled:opacity-50"
                onClick={() => {
                  if (stage < 3) showStage(null);
                  changeOctave(60);
                  setPlay(true);
                  canvas.current?.focus({ preventScroll: true });
                }}
              >
                <Piano size={17} /> Play
              </button>
              <button
                className={pill}
                disabled={!ready || stage < 5}
                onClick={() => setOpen(!open)}
              >
                {open ? "Close lid" : "Open lid"}
              </button>
              <button
                className={round}
                aria-label="Reset view"
                disabled={!ready}
                onClick={() => {
                  scene.current?.reset();
                  setOpen(true);
                }}
              >
                <RotateCcw size={15} />
              </button>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-[#73695b]">
              <Rotate3D size={15} /> Drag to rotate
              {stage >= 3 ? " · Tap keys to play" : ""}
            </p>
          </>
        )}
        {audioError && (
          <p role="status" className="text-xs">
            Audio unavailable. Check your connection and try again.
          </p>
        )}
      </div>

      {!play && (
        <div className="border-t border-black/10 bg-white/35 px-4 py-3 sm:px-6">
          {preview === null ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-[#73695b]">Complete piano</span>
              <button
                className="cursor-pointer font-medium underline underline-offset-4"
                disabled={!ready}
                onClick={() => showStage(Math.max(0, earned))}
              >
                View my progress
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{steps[stage]}</span>
                <button
                  className="cursor-pointer underline underline-offset-4"
                  onClick={() => showStage(null)}
                >
                  Complete piano
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                value={stage}
                aria-label="Explore assembly milestones"
                aria-valuetext={steps[stage]}
                onChange={(e) => showStage(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer accent-[#926825]"
              />
              <div className="flex items-center justify-between text-xs text-[#73695b]">
                <span>
                  {stage === earned ? "My progress" : "Preview"} ·{" "}
                  {thresholds[stage].toLocaleString("en-GB", {
                    style: "currency",
                    currency: "GBP",
                    maximumFractionDigits: 0,
                  })}
                </span>
                <button
                  className="cursor-pointer underline underline-offset-2"
                  onClick={() => showStage(Math.max(0, earned))}
                >
                  My milestone
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

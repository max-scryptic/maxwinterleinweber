"use client";

import {
  ArrowUpRight,
  AudioWaveform,
  Eject,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useWalkShortcut } from "./walk-shortcut";
import { ControlMode, WalkControls } from "./walk-controls";
import { Walker, type Stop } from "./walking";
import { MixControls } from "./mix-controls";
import { Spectrum, flatMix } from "./spectrum";
import { Keyboard } from "./keyboard";
import { ObjectTag, useObjectTag } from "./object-tag";
import { Sip } from "./coffee";
import { savedSwitch, saveSwitch } from "./settings";
import { useSky } from "./use-sky";
import { StudioSound, type Cue } from "./studio-sound";
import { historyDepth, viewFromSearch, visit } from "./studio-url";
import Scene from "./scene";
import { modelView } from "./model-layout";
import { ModelControls } from "./model-controls";
import { VideoControls } from "./video-controls";
import { Spinner } from "../ui/spinner";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffectEvent,
} from "react";
import { projects } from "./projects";
import { loaderPeriod } from "./display";
import type { StudioProps } from "../portfolio-view";
import {
  PanHint,
  Navigation,
  Hotspots,
  ModelTarget,
  FloorLampTarget,
  Details,
  type DeskSelection,
} from "./navigation";
import { TOUCH, useMediaQuery } from "@/hooks/use-media-query";
import { roomModel, rememberModel, type VersionId } from "@/lib/figure";
import {
  backView,
  walkSpace,
  floor,
  groundPoint,
  project,
  cdPanel,
  transports,
  calendarFrame,
  isScan,
  roomWidth,
  windowFrame,
  shot,
  type TvState,
  type View,
} from "./views";
import {
  arrangement,
  cartTarget,
  target,
  discPosition,
  monitorFrame,
  mugAt,
  raise,
} from "./placement";
import styles from "./console.module.css";

// Eject runs the way in backwards: the website goes dark inside the frame
// ("dissolving"), the camera pulls back behind it ("ejecting"), and the frame
// fades once the 3D monitor's own casing is in view ("releasing").
type Stage =
  | "idle"
  | "loading"
  | "playing"
  | "dissolving"
  | "ejecting"
  | "releasing"
  | "returning";

// A site may redirect between its www and bare domains. Treat them as one.
const bare = (origin: string) => origin.replace("://www.", "://");

// Start fetching the project on the click, before the camera or cartridge
// moves. Keep the same iframe when opening the dialog so navigation never
// restarts on arrival.
function fadeOut(element: HTMLElement, duration: number, done: () => void) {
  const animation = element.animate(
    [{ opacity: getComputedStyle(element).opacity }, { opacity: 0 }],
    { duration, fill: "forwards", easing: "ease-in-out" },
  );
  animation.onfinish = done;
  return () => animation.cancel();
}

function Screen({
  index,
  docked,
  eject,
  dissolving,
  releasing,
  onDissolved,
  onReleased,
  bar,
}: {
  index: number;
  bar: number;
  docked: boolean;
  eject: () => void;
  dissolving: boolean;
  releasing: boolean;
  onDissolved: () => void;
  onReleased: () => void;
}) {
  const project = projects[index];
  const frame = useRef<HTMLIFrameElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  // The loading screen gives way shortly after the site announces itself, or
  // at its full load if that comes first.
  const [announced, setAnnounced] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!announced || dissolving) return;
    // Sites announce themselves from the head, before there is a page to see.
    // Give them a moment to draw it rather than fading to a blank screen.
    const timer = setTimeout(() => setLoaded(true), 500);
    return () => clearTimeout(timer);
  }, [announced, dissolving]);
  const loader = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Join the 3D loading bar in step.
    loader.current!.style.setProperty(
      "--phase",
      -(performance.now() % loaderPeriod) + "ms",
    );
  }, []);
  // A cross-origin page owns its cursor and keyboard events. Cooperating
  // sites announce themselves before their first paint, on every page they
  // open, and can forward Escape from the focused page.
  const receive = useEffectEvent((event: MessageEvent) => {
    if (
      event.source !== frame.current?.contentWindow ||
      bare(event.origin) !== bare(new URL(project.url).origin)
    )
      return;
    if (event.data === "studio:ready") {
      // The page turns on the pixel cursor when it hears back.
      frame.current?.contentWindow?.postMessage("studio:monitor", event.origin);
      setAnnounced(true);
    } else if (event.data === "studio:eject" && docked && !dissolving) eject();
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => receive(event);
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  useLayoutEffect(() => {
    if (!docked) return;
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, [docked]);
  useLayoutEffect(() => {
    if (!dissolving) return;
    // Only the website goes dark. Hold it there until unmount so it can't
    // flash back. An early eject starts from the fade already reached.
    return fadeOut(frame.current!, 280, onDissolved);
  }, [dissolving, onDissolved]);
  useLayoutEffect(() => {
    if (releasing) return fadeOut(dialog.current!, 220, onReleased);
  }, [releasing, onReleased]);
  return (
    <dialog
      ref={dialog}
      inert={dissolving}
      data-loaded={loaded}
      style={{ "--loader": bar + "px" } as React.CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        eject();
      }}
      className={styles.monitor}
      aria-label={project.name + " monitor"}
    >
      <nav aria-label="Monitor controls">
        <strong>{project.name}</strong>
        <a href={project.url} target="_blank" rel="noopener noreferrer">
          Open site <ArrowUpRight size={16} />
        </a>
        <button
          autoFocus
          aria-label="Eject"
          aria-keyshortcuts="Escape"
          data-fx="none"
          onClick={eject}
          className={styles.eject}
        >
          <Eject size={15} /> Eject
        </button>
      </nav>
      <div className={styles.glass}>
        <div
          ref={loader}
          className={styles.loader}
          role={loaded ? undefined : "status"}
          aria-label={loaded ? undefined : "Loading website"}
        >
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <iframe
          ref={frame}
          title={project.name}
          src={project.url}
          allowFullScreen
          onLoad={() => {
            if (!dissolving) setLoaded(true);
          }}
        />
      </div>
    </dialog>
  );
}

export function Console({
  pixelFont,
  tracks,
  days,
  walkEntry,
  ready,
  onReady,
}: StudioProps) {
  const [walker, setWalker] = useState<Walker | null>(null);
  const [strolled, setStrolled] = useState(false);
  // Tapping the floor is for touch screens. A computer walks with its keys.
  const tapToWalk = useMediaQuery(TOUCH);
  const [tv, setTv] = useState<TvState>({ mode: "off" });
  const [shutdown, setShutdown] = useState<View | null>(null);
  const [scan, setScan] = useState<VersionId>(roomModel);
  const [loadedScan, setLoadedScan] = useState<VersionId>(scan);
  const watching = tv.mode === "watching";
  const [channel, setChannel] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  // The address decides where a visit starts, so a stop can be shared.
  const [view, setView] = useState<View>(
    () => viewFromSearch(window.location.search) ?? "room",
  );
  const pending = useRef<DeskSelection | null>(null);
  // The cartridge picked from across the room, already loading its site.
  const [queued, setQueued] = useState<number | null>(null);
  const [arrived, setArrived] = useState<View | null>(view);
  const atModel = view === "activity" && arrived === view;
  const [city, setCity] = useState(true);
  const [selection, setSelection] = useState<string | null>(null);
  const spin = useRef(0);
  const [preview, scrub] = useState<number | null>(null);
  const [pan, setPan] = useState<number | null>(null);
  const [angle, setAngle] = useState(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const [glow, setGlow] = useState<string | null>(null);
  const sky = useSky();
  const [sip] = useState(() => new Sip());
  function highlight(element: HTMLElement) {
    setGlow(element.dataset.object ?? null);
  }
  const [light, setLight] = useState(true);
  const [floorLight, setFloorLight] = useState(true);
  const [note, setNote] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState<number | null>(null);
  const [readyTrack, setReadyTrack] = useState<number | null>(null);
  const loadingDisc = track !== null && track !== readyTrack;
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const [mix, setMix] = useState(flatMix);
  const [rave, setRave] = useState(false);
  const [spectrum] = useState(() => new Spectrum());
  const [sound, setSound] = useState(() => savedSwitch("sound"));
  const [effects, setEffects] = useState(() => savedSwitch("effects"));
  const [fx] = useState(() => new StudioSound(sound, effects));
  const { tag, handlers: tagHandlers, clear: clearTag } = useObjectTag();
  const rack = useRef<HTMLButtonElement>(null);

  function openPlayer() {
    setGlow(null);
    go("player");
  }

  const [index, select] = useState(0);
  const [stage, setStage] = useState<Stage>("idle");
  const [fontReady, setFontReady] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const machine = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [layout, setLayout] = useState(() => arrangement(1, 1));
  // Pinning a day changes the display without rebuilding the board texture or geometry.
  const model = useMemo(
    () => modelView(days, calendarFrame(layout, city)),
    [days, layout, city],
  );
  const selectedDay = model.cells.find((cell) => cell.day.date === selection);
  const [hover, setHover] = useState<number | null>(null);
  const busy = stage !== "idle";
  const turnedBack = useRef(false);
  const inserted =
    stage === "loading" || stage === "playing" || stage === "dissolving";
  const screening = busy && stage !== "returning" ? index : queued;
  const beginPullback = useCallback(() => setStage("ejecting"), []);
  const finishRelease = useCallback(() => setStage("returning"), []);

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setLayout(arrangement(contentRect.width, contentRect.height));
    });
    observer.observe(machine.current!);
    let active = true;
    const media = player.current!;
    Promise.all([
      document.fonts.load("16px " + pixelFont.split(",")[0]),
      document.fonts.load("700 16px Kalam"),
    ])
      .catch(() => undefined)
      .then(() => {
        if (active) setFontReady(true);
      });
    return () => {
      active = false;
      media.pause();
      observer.disconnect();
      void audio.current?.close();
      audio.current = null;
    };
  }, [pixelFont]);

  useEffect(() => {
    void fx.preload();
    const hide = () => fx.setAudible({ hidden: document.hidden });
    hide();
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [fx]);

  // Browsers only allow sound after a press, and footsteps and rain have no
  // press of their own. Open the audio on the first one, whatever it was for.
  const unlock = useEffectEvent(() => void soundContext());
  useEffect(() => {
    const events = ["click", "keydown", "touchend"] as const;
    const open = () => unlock();
    for (const event of events) window.addEventListener(event, open, true);
    return () => {
      for (const event of events) window.removeEventListener(event, open, true);
    };
  }, []);

  useEffect(
    () => walker?.onFootfall((surface) => fx.step(surface)),
    [walker, fx],
  );

  function ejectDisc() {
    player.current?.pause();
    setPlaying(false);
    player.current?.removeAttribute("src");
    player.current?.load();
    go("desk");
    setGlow(null);
    setTrack(null);
    setFailed(false);
  }

  function play(media: HTMLAudioElement) {
    void media.play().catch((error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
  }

  // Only the disc that finished entering the drive may start automatically.
  // Manual pause/resume and mute don't change either index.
  useEffect(() => {
    const media = player.current;
    if (media && !media.muted && track !== null && track === readyTrack) {
      play(media);
    }
  }, [track, readyTrack]);

  // Unlock Web Audio on the original press, before camera and CD travel.
  // If analysis is unavailable the media element can still play directly.
  function prepareMusic() {
    try {
      const ctx = soundContext();
      if (!ctx) return;
      const attach = () => {
        if (player.current && ctx === audio.current)
          spectrum.connect(ctx, player.current);
      };
      if (ctx.state === "running") attach();
      else
        void ctx
          .resume()
          .then(attach)
          .catch(() => {});
    } catch {
      // Some browsers disable Web Audio while allowing native playback.
    }
  }

  function music(step = 0, disc?: number) {
    const media = player.current;
    if (!media || !tracks.length) return;
    if (disc === undefined && !step && !media.paused) {
      media.pause();
      return;
    }
    prepareMusic();
    const next = disc ?? ((track ?? 0) + step + tracks.length) % tracks.length;
    if (!sound) {
      setSound(true);
      fx.setAudible({ sound: true });
      media.muted = false;
    }
    setFailed(false);
    if (next === track) {
      if (!loadingDisc) play(media);
      return;
    }
    // Stop the previous song before reversing its animation. Load the next
    // file within the user gesture, keeping its playhead at the beginning.
    media.pause();
    setPlaying(false);
    media.src = tracks[next].src;
    media.load();
    setTrack(next);
  }

  function soundContext() {
    if (!window.AudioContext) return null;
    if (!audio.current || audio.current.state === "closed")
      audio.current = new AudioContext();
    const ctx = audio.current;
    fx.use(ctx);
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    return ctx;
  }

  function toggleSound() {
    if (sound) player.current?.pause();
    fx.setAudible({ sound: !sound });
    setSound(!sound);
    saveSwitch("sound", !sound);
  }

  function toggleLight(on: boolean, change: (on: boolean) => void) {
    fx.play(on ? "lamp-on" : "lamp-off");
    change(on);
  }

  const atDesk = arrived === "desk" && view === "desk";
  const roomUnit = shot("room", layout).unit;
  // Open on the desk and Max when the room is wider than the screen.
  const extent = Math.max(0, (roomUnit * roomWidth - layout.width) / 2);
  const shift = Math.min(extent, Math.max(-extent, pan ?? roomUnit * 9));
  const travel = useCallback(
    (next: View) => {
      if (busy) return;
      setShutdown(null);
      pending.current = null;
      setQueued(null);
      if (next !== "videos") setTv({ mode: "off" });
      else
        setTv((state) =>
          state.mode === "watching" ? { mode: "channels" } : state,
        );
      setPressed(null);
      setGlow(null);
      setHover(null);
      clearTag();
      scrub(null);
      if (!isScan(next)) setAngle(walker && next === "piano" ? -0.22 : 0);
      if (next === "activity") {
        if (view !== next) spin.current = 0;
      } else {
        setCity(true);
        setSelection(null);
      }
      if (next !== view && walker) setArrived(null);
      setView(next);
    },
    [busy, view, walker, clearTag],
  );
  // Keep the camera and the live picture in place until the CRT has cooled.
  const go = useCallback(
    (next: View) => {
      if (shutdown) return;
      if (
        view === "videos" &&
        arrived === view &&
        !busy &&
        tv.mode !== "off" &&
        next !== "videos"
      ) {
        setGlow(null);
        fx.play("tv-off");
        setShutdown(next);
      } else travel(next);
    },
    [view, arrived, busy, tv.mode, shutdown, travel, fx],
  );

  // Give each stop its own history entry. After Back or Forward the address
  // is already right, and it stays bare while the studio is closing.
  const depth = useRef(0);
  useEffect(() => {
    const current = viewFromSearch(window.location.search);
    if (current && current !== view)
      visit(view, isScan(current) && isScan(view));
    depth.current = historyDepth();
  }, [view]);
  const onHistory = useEffectEvent((event: PopStateEvent) => {
    const next = viewFromSearch(window.location.search);
    if (!next) return;
    if (busy) {
      // A cartridge fills the screen. Take it out and stay at the desk.
      const step = depth.current - historyDepth(event.state);
      if (step) window.history.go(step);
      if (next !== view) {
        if (stage === "loading") turnedBack.current = true;
        else if (stage === "playing") toggle();
      }
      return;
    }
    depth.current = historyDepth(event.state);
    if (shutdown) setShutdown(next === "videos" ? null : next);
    else if (next !== view) go(next);
  });
  useEffect(() => {
    const move = (event: PopStateEvent) => onHistory(event);
    window.addEventListener("popstate", move);
    return () => window.removeEventListener("popstate", move);
  }, []);

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.defaultPrevented || document.querySelector("dialog[open]"))
        return;
      if (event.key === "Escape") {
        go(backView(view, watching));
      } else if (
        view === "window" &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        const { travel } = windowFrame(layout);
        const step = event.key === "ArrowLeft" ? -2 : 2;
        setAngle((x) => Math.max(-travel, Math.min(travel, x + step)));
      }
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [go, watching, view, layout]);

  function activate(stop: Stop) {
    if (stop === "lamp") toggleLight(!floorLight, setFloorLight);
    else go(stop);
  }

  function rest() {
    setStage("idle");
    requestAnimationFrame(() =>
      buttons.current[index]?.focus({ preventScroll: true }),
    );
  }

  function toggle(next = index) {
    if (!busy) {
      setGlow(null);
      select(next);
      setHover(null);
    }
    if (stage !== "idle" && stage !== "playing") return;
    const instant = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (instant && busy) rest();
    else setStage(busy ? "dissolving" : instant ? "playing" : "loading");
    soundContext();
    fx.play(busy ? "cartridge-out" : "cartridge-in");
  }

  // Let the camera settle before moving anything on the desk. Navigating
  // elsewhere during the trip cancels the queued selection.
  function arrive(destination: View) {
    setArrived(destination);
    const selection = pending.current;
    if (!selection) return;
    pending.current = null;
    setQueued(null);
    if (destination !== "desk") return;
    if (selection.kind === "cd") music(0, selection.index);
    else toggle(selection.index);
  }

  const inRoom = ready && !busy && view === "room" && arrived === view;
  function enterCharacter() {
    setGlow(null);
    drag.current = null;
    setStrolled(false);
    setWalker(new Walker(walkSpace, layout));
  }
  useWalkShortcut(walkEntry, inRoom && !walker, enterCharacter);

  function advance(step: number) {
    const current = buttons.current.findIndex(
      (button) => button === document.activeElement,
    );
    const next =
      ((current < 0 ? (hover ?? index) : current) + step + projects.length) %
      projects.length;
    buttons.current[next]?.focus();
  }

  function takeSip() {
    setGlow(null);
    sip.start();
  }

  return (
    <div
      className={styles.room}
      data-busy={busy}
      onClick={(event) => {
        // Every control clicks. Name a different sound with data-fx, or
        // "none" where the action has one of its own.
        const control = (event.target as Element).closest<HTMLElement>(
          "button, a",
        );
        const cue = control && (control.dataset.fx ?? "tap");
        if (cue && cue !== "none") fx.play(cue as Cue);
      }}
    >
      {inRoom && (
        <>
          <ControlMode
            walking={!!walker}
            toggle={() => (walker ? setWalker(null) : enterCharacter())}
          />
          {walker && (
            <WalkControls
              entryRef={walkEntry}
              walker={walker}
              activate={activate}
              exit={() => setWalker(null)}
              lit={floorLight}
              strolled={strolled}
            />
          )}
        </>
      )}
      {ready && !busy && <Navigation view={view} go={go} watching={watching} />}
      {ready && view === "window" && arrived === view && sky.weather && (
        <a
          className={styles.weather}
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <b>{sky.weather.label} near you</b> Weather by Open-Meteo
        </a>
      )}
      <div className={styles.header} hidden={busy || !ready} inert={busy}>
        {ready && track !== null && view !== "player" && (
          <button
            className={styles.nowPlaying}
            aria-label="Open music controls"
            data-object="player"
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch") highlight(event.currentTarget);
            }}
            onPointerLeave={() => setGlow(null)}
            onClick={openPlayer}
          >
            {loadingDisc ? (
              <Spinner
                aria-hidden
                className="size-3.5 motion-reduce:animate-none"
              />
            ) : playing ? (
              <Play size={14} />
            ) : (
              <Pause size={14} />
            )}
            <span style={{ fontFamily: pixelFont }}>{tracks[track].title}</span>
            <SlidersHorizontal size={16} />
          </button>
        )}
        <button
          aria-label="Sound effects"
          aria-pressed={sound && effects}
          disabled={!sound}
          data-fx="none"
          onClick={() => {
            fx.setAudible({ effects: !effects });
            if (!effects) fx.play("switch");
            setEffects(!effects);
            saveSwitch("effects", !effects);
          }}
        >
          <AudioWaveform size={18} />
          <b>FX</b> <i>{sound && effects ? "on" : "off"}</i>
        </button>
        <button
          aria-label="Sound"
          aria-pressed={sound}
          data-fx="none"
          onClick={toggleSound}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />} Sound{" "}
          {sound ? "on" : "off"}
        </button>
      </div>
      {ready && !walker && view === "room" && extent > 1 && (
        <PanHint shift={shift} extent={extent} move={setPan} />
      )}
      <div
        className={styles.stage}
        {...tagHandlers}
        data-pannable={
          (view === "window" && windowFrame(layout).travel > 0) || undefined
        }
        data-walkable={(tapToWalk && walker && inRoom) || undefined}
        onClick={(e) => {
          if (!tapToWalk || !walker || !inRoom) return;
          const box = e.currentTarget.getBoundingClientRect();
          const [x, z] = groundPoint(
            walker.follow(layout),
            e.clientX - box.left - box.width / 2,
            e.clientY - box.top - box.height / 2,
            floor,
          );
          if (walker.walkTo(x, z)) setStrolled(true);
        }}
        data-view={isScan(view) ? "scans" : view === "savings" ? "piano" : view}
        onPointerDown={(e) => {
          if (
            (!walker && view === "room" && extent > 0) ||
            view === "window" ||
            view === "piano" ||
            view === "savings" ||
            isScan(view)
          )
            drag.current = {
              x: e.clientX,
              from: view === "room" ? shift : angle,
              moved: false,
            };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || !e.buttons) return;
          const dx = e.clientX - start.x;
          if (Math.abs(dx) < 5 && !start.moved) return;
          start.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setGlow(null);
          if (view === "piano" || view === "savings")
            setAngle(Math.max(-0.25, Math.min(0.51, start.from + dx * 0.004)));
          else if (view === "window") {
            const { unit, travel } = windowFrame(layout);
            setAngle(
              Math.max(-travel, Math.min(travel, start.from - dx / unit)),
            );
          } else if (isScan(view)) setAngle(start.from + dx * 0.012);
          else setPan(Math.max(-extent, Math.min(extent, start.from + dx)));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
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
                  walker,
                  failed,
                  model,
                  spin,
                  selectedDay,
                  channel,
                  tvMode: tv.mode,
                  pressed,
                  view,
                  pan: shift,
                  angle,
                  scan,
                  onScanReady: setLoadedScan,
                  preview,
                  sky,
                  sip,
                  light,
                  floorLight,
                  playing,
                  player,
                  spectrum,
                  fx,
                  mix,
                  rave,
                  note,
                  highlight: glow,
                  track,
                  readyTrack,
                  onDiscReady: setReadyTrack,
                  tracks,
                }}
                layout={layout}
                hover={hover}
                onArrival={arrive}
                onReady={() => {
                  if (view !== "room") walkEntry.current = null;
                  if (!ready && walkEntry.current) enterCharacter();
                  onReady();
                }}
                index={index}
                inserted={inserted}
                loading={stage === "loading" || stage === "playing"}
                onDock={() => {
                  if (!turnedBack.current) return setStage("playing");
                  // Back was pressed while it was still loading.
                  turnedBack.current = false;
                  setStage("returning");
                  fx.play("cartridge-out");
                }}
                framed={stage === "ejecting"}
                onUndock={() => setStage("releasing")}
                onRest={rest}
              />
            )}
          </div>
        </div>
        {ready && !walker && view === "room" && arrived === view && (
          <Hotspots
            layout={layout}
            pan={shift}
            highlight={setGlow}
            go={go}
            sip={takeSip}
            tracks={tracks}
            track={track}
            insert={(selection) => {
              if (selection.kind === "cd") prepareMusic();
              go("desk");
              pending.current = selection;
              if (selection.kind !== "cd") setQueued(selection.index);
            }}
          />
        )}
        {ready &&
          arrived === view &&
          ((!walker && view === "room") ||
            view === "piano" ||
            view === "savings") && (
            <FloorLampTarget
              pose={shot(view, layout, shift, angle)}
              layout={layout}
              lit={floorLight}
              toggle={() => toggleLight(!floorLight, setFloorLight)}
              highlight={setGlow}
            />
          )}
        {ready &&
          arrived === view &&
          ((!walker && view === "room") || view === "piano") && (
            <ModelTarget
              pose={shot(view, layout, shift, angle)}
              layout={layout}
              go={go}
              highlight={setGlow}
            />
          )}
        {atDesk && (
          <section
            className={styles.targets}
            onKeyDown={(e) => {
              if (busy || e.metaKey || e.altKey || e.ctrlKey) return;
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                advance(e.key === "ArrowRight" ? 1 : -1);
              }
            }}
            aria-label="Project cartridges"
          >
            {projects.map((item, i) => {
              return (
                <button
                  key={item.name}
                  ref={(el) => {
                    buttons.current[i] = el;
                  }}
                  aria-label={item.name}
                  data-tag={busy ? undefined : item.name}
                  data-fx="none"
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
        )}
        {view === "mixer" && arrived === view && (
          <MixControls
            layout={layout}
            mix={mix}
            change={(value) => {
              spectrum.setMix(value);
              setMix(value);
            }}
            rave={rave}
            toggle={() => setRave((on) => !on)}
            highlight={setGlow}
          />
        )}
        {view === "player" && arrived === view && (
          <section aria-label="CD player" className={styles.gear}>
            {transports.map(({ id, x, label }) => {
              const name = "cd-" + id;
              const pose = shot("player", layout);
              const [dx, dy] = project(pose, [
                layout.monitor[0] + x,
                cdPanel.y,
                layout.monitor[2] + cdPanel.z,
              ]);
              return (
                <button
                  key={id}
                  aria-label={id === "play" && playing ? "Pause music" : label}
                  data-fx="switch"
                  disabled={
                    track === null
                      ? id !== "play"
                      : id === "play" && loadingDisc
                  }
                  style={{
                    left: layout.width / 2 + dx,
                    top: layout.height / 2 + dy,
                    width: pose.unit * 0.41,
                    height: Math.max(44, pose.unit * 0.34),
                    transform: "translate(-50%,-50%)",
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "touch") setGlow(name);
                  }}
                  onPointerLeave={() => {
                    setGlow(null);
                    setPressed(null);
                  }}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible"))
                      setGlow(name);
                  }}
                  onBlur={() => {
                    setGlow(null);
                    setPressed(null);
                  }}
                  onPointerDown={() => setPressed(name)}
                  onPointerUp={() => setPressed(null)}
                  onPointerCancel={() => setPressed(null)}
                  onClick={() => {
                    if (id === "eject") ejectDisc();
                    else music(id === "previous" ? -1 : id === "next" ? 1 : 0);
                  }}
                />
              );
            })}
          </section>
        )}
        <audio
          ref={player}
          muted={!sound}
          onPlaying={() => setPlaying(true)}
          onPause={() => {
            spectrum.clearEcho();
            setPlaying(false);
          }}
          onEmptied={() => spectrum.clearEcho()}
          onEnded={() => music(1)}
        />
        {ready &&
          !busy &&
          arrived === view &&
          (atDesk || (!walker && view === "room")) && (
            <Keyboard
              layout={layout}
              pose={shot(view, layout, shift)}
              sound={sound}
              press={setNote}
              highlight={setGlow}
            />
          )}
        {atDesk && ready && !busy && (
          <>
            <section
              aria-label="Studio"
              className={styles.gear}
              onPointerOver={(e) => {
                if (e.pointerType !== "touch")
                  highlight(e.target as HTMLElement);
              }}
              onPointerOut={() => setGlow(null)}
              onFocus={(e) => {
                if (e.target.matches(":focus-visible")) highlight(e.target);
              }}
              onBlur={() => setGlow(null)}
            >
              <button
                data-object="window"
                data-tag="City"
                aria-label="Look out over the city"
                style={target(
                  layout,
                  layout.windowPane,
                  layout.compact ? 4.7 : 5.3,
                  layout.compact ? 2.3 : 2.7,
                  -0.25,
                )}
                onClick={() => go("window")}
              />
              <a
                href="https://www.scryptic.co.uk"
                target="_blank"
                rel="noopener noreferrer"
                data-object="poster"
                data-tag="Scryptic"
                aria-label="Visit Scryptic"
                style={target(layout, layout.poster, 1.88, 2.19, -0.27)}
              />
              <button
                data-object="lamp"
                data-tag="Desk lamp"
                data-fx="none"
                aria-label="Desk lamp"
                aria-pressed={light}
                onClick={() => toggleLight(!light, setLight)}
                style={target(layout, layout.lamp, 1.7, 1.92)}
              />
              <button
                data-object="mug"
                data-tag="Coffee"
                data-fx="none"
                aria-label="Coffee. Give Max a sip"
                onClick={takeSip}
                style={target(layout, raise(mugAt(layout), 0.55), 1.4, 1.4)}
              />
              <button
                data-object="mixer"
                data-tag="Audio mixer"
                aria-label="Audio mixer"
                style={target(
                  layout,
                  layout.mixer,
                  2.85 * layout.mixerScale,
                  1.65 * layout.mixerScale,
                  -0.06,
                )}
                onClick={() => go("mixer")}
              />
              {tracks.map((song, i) =>
                track === i ? null : (
                  <button
                    key={song.src}
                    data-object={`disc-${i}`}
                    data-tag={"Play " + song.title}
                    data-fx="none"
                    aria-label={"Play CD: " + song.title}
                    style={target(layout, discPosition(layout, i), 1.67, 1.02)}
                    onClick={(e) => {
                      if (e.currentTarget.matches(":focus-visible"))
                        rack.current?.focus({ preventScroll: true });
                      else setGlow(null);
                      music(0, i);
                    }}
                  />
                ),
              )}
              {!!tracks.length && (
                <button
                  ref={rack}
                  data-object="player"
                  data-tag="CD player"
                  aria-label="CD player"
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
            </section>
            {failed && (
              <output className={styles.status}>Audio unavailable</output>
            )}
          </>
        )}
        {tag && !busy && <ObjectTag tag={tag} font={pixelFont} />}
      </div>
      {atModel && (
        <ModelControls
          model={model}
          selected={selectedDay}
          spin={spin}
          switchView={() => {
            setGlow(null);
            setCity(!city);
          }}
          layout={layout}
          change={setSelection}
          highlight={setGlow}
        />
      )}
      {view === "videos" && (
        <VideoControls
          tv={tv}
          fx={fx}
          onShutdown={shutdown ? () => travel(shutdown) : undefined}
          setTv={setTv}
          tune={setChannel}
          press={setPressed}
          sound={sound}
          index={channel}
          visible={arrived === "videos"}
          highlight={setGlow}
          layout={layout}
          back={() => go("room")}
          player={player}
        />
      )}
      {ready &&
        (arrived === view || (arrived && isScan(arrived) && isScan(view))) &&
        !busy && (
          <Details
            go={go}
            scan={scan}
            loading={scan !== loadedScan}
            selectScan={(model) => {
              setScan(model);
              rememberModel(model);
            }}
            highlight={setGlow}
            layout={layout}
            view={view}
            angle={angle}
            preview={preview}
            scrub={scrub}
          />
        )}
      {screening !== null && (
        <Screen
          key={screening}
          index={screening}
          bar={monitorFrame(layout).loader}
          docked={busy && stage !== "loading"}
          eject={() => toggle()}
          dissolving={busy && stage !== "loading" && stage !== "playing"}
          releasing={stage === "releasing"}
          onDissolved={beginPullback}
          onReleased={finishRelease}
        />
      )}
    </div>
  );
}

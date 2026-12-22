import {
  useCallback,
  useEffect,
  useState,
  useRef,
  type RefObject,
} from "react";
import { ArrowUpRight } from "lucide-react";
import type { Upload } from "@/lib/uploads";
import { channels } from "@/lib/channels";
import { Spinner } from "../ui/spinner";
import type { Layout } from "./placement";
import type { StudioSound } from "./studio-sound";
import {
  shot,
  tvGlass,
  tvKeys,
  tvKeyY,
  tvTouchTarget,
  type TvState,
} from "./views";
import styles from "./console.module.css";

const playerOrigin = "https://www.youtube-nocookie.com";

function VideoPlayer({ upload, sound }: { upload: Upload; sound: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Keep the src stable when the studio's master volume changes.
  const [mutedAtStart] = useState(!sound);
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      JSON.stringify({
        event: "command",
        func: sound ? "unMute" : "mute",
        args: [],
      }),
      playerOrigin,
    );
  }, [sound]);
  const params = new URLSearchParams({
    autoplay: "1",
    playsinline: "1",
    rel: "0",
    enablejsapi: "1",
    origin: window.location.origin,
    mute: mutedAtStart ? "1" : "0",
  });
  return (
    <iframe
      ref={frame}
      title={upload.title || "YouTube video"}
      src={playerOrigin + "/embed/" + upload.id + "?" + params}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

export function VideoControls({
  index,
  onShutdown,
  tv,
  fx,
  setTv,
  tune,
  layout,
  visible,
  back,
  player,
  highlight,
  sound,
  press,
}: {
  index: number;
  tv: TvState;
  fx: StudioSound;
  onShutdown?: () => void;
  setTv: (state: TvState) => void;
  tune: (index: number) => void;
  layout: Layout;
  visible: boolean;
  back: () => void;
  player: RefObject<HTMLAudioElement | null>;
  highlight: (key: string | null) => void;
  press: (key: string | null) => void;
  sound: boolean;
}) {
  const channel = channels[index];
  const [feed, setFeed] = useState<{ index: number; uploads: Upload[] } | null>(
    null,
  );
  const uploads = feed?.index === index ? feed.uploads : null;
  const off = tv.mode === "off";
  const watching = tv.mode === "watching";
  const { unit, dy } = shot("videos", layout);
  const upload = watching ? uploads?.[tv.video] : undefined;
  // Leave the feed and CD player alone until the TV is switched on.
  useEffect(() => {
    if (off) return;
    const request = new AbortController();
    fetch("/api/videos?channel=" + encodeURIComponent(channel.handle), {
      signal: request.signal,
    })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list: Upload[]) => {
        if (request.signal.aborted) return;
        setFeed({ index, uploads: list });
        // A viewer may have pressed Play while the feed was loading.
        if (!list.length) setTv({ mode: "channels" });
      });
    return () => request.abort();
  }, [channel, index, off, setTv]);
  useEffect(() => {
    if (visible && upload) player.current?.pause();
  }, [visible, upload, player]);

  const skip = useCallback(
    (step: number) => {
      fx.play("tv-tune");
      if (watching && uploads?.length) {
        setTv({
          mode: "watching",
          video: (tv.video + step + uploads.length) % uploads.length,
        });
      } else {
        setTv({ mode: "channels" });
        tune((index + step + channels.length) % channels.length);
      }
    },
    [watching, tv, uploads, setTv, tune, index, fx],
  );

  useEffect(() => {
    if (!visible || off || onShutdown) return;
    function onKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      skip(event.key === "ArrowLeft" ? -1 : 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, off, skip, onShutdown]);

  if (!visible) return null;
  return (
    <section
      aria-label={off ? "TV off" : channel.name + " TV"}
      className={styles.tv}
      inert={!!onShutdown}
      style={{ top: layout.height / 2 + dy }}
    >
      {!off && (
        <>
          <div
            className={styles.tube}
            style={{
              width: unit * tvGlass.width,
              height: unit * tvGlass.height,
              top: -unit * tvGlass.y,
            }}
          >
            {onShutdown && (
              <div
                className={styles.shutdown}
                onAnimationEnd={(event) => {
                  if (event.target === event.currentTarget) onShutdown();
                }}
              >
                <span />
              </div>
            )}
            {!watching && uploads?.length !== 0 ? (
              <button
                className={styles.watch}
                data-fx="switch"
                aria-label={"Watch " + channel.name}
                onClick={() => setTv({ mode: "watching", video: 0 })}
              />
            ) : upload ? (
              <VideoPlayer
                key={upload.id}
                upload={upload}
                sound={sound && !onShutdown}
              />
            ) : uploads === null ? (
              <span className={styles.tuning}>
                <Spinner aria-label="Tuning in" />
              </span>
            ) : (
              <a
                href={channel.href + "/videos"}
                target="_blank"
                rel="noreferrer"
                aria-label={"Watch " + channel.name + " on YouTube"}
              >
                <span>
                  YouTube <ArrowUpRight size="1.15em" />
                </span>
              </a>
            )}
          </div>
          <span aria-live="polite" className="sr-only">
            {upload ? channel.name + " · " + upload.title : channel.name}
          </span>
        </>
      )}
      <nav aria-label="TV controls">
        {tvKeys.map((key) => {
          const { id, x, width } = key;
          if (off && id !== "power") return null;
          let label: string = key.label;
          if (off) label = "Turn on TV";
          else if (id === "channel" && watching) label = "Exit video";
          else if (id === "previous" || id === "next")
            label += upload ? " video" : " channel";
          const name = "tv-" + id;
          const target = {
            "aria-label": label,
            title: label,
            "data-fx": "switch",
            style: {
              left: x * unit,
              top: -tvKeyY * unit,
              ...tvTouchTarget(width, unit),
            },
            onPointerEnter: (e: React.PointerEvent) => {
              if (e.pointerType === "mouse") highlight(name);
            },
            onPointerDown: () => press(name),
            onPointerUp: () => press(null),
            onPointerCancel: () => press(null),
            onPointerLeave: () => {
              press(null);
              highlight(null);
            },
            onFocus: (e: React.FocusEvent) => {
              if (e.currentTarget.matches(":focus-visible")) highlight(name);
            },
            onBlur: () => {
              press(null);
              highlight(null);
            },
          };
          if (id === "power")
            return (
              <button
                key={id}
                {...target}
                data-fx="none"
                onClick={() => {
                  if (!off) return back();
                  fx.play("tv-on");
                  setTv({ mode: "channels" });
                }}
              />
            );
          if (id === "channel" && watching)
            return (
              <button
                key={id}
                {...target}
                onClick={() => setTv({ mode: "channels" })}
              />
            );
          if (id === "channel")
            return (
              <a
                key={id}
                {...target}
                href={channel.href}
                target="_blank"
                rel="noreferrer"
              />
            );
          return (
            <button
              key={id}
              {...target}
              data-fx="none"
              disabled={!!upload && uploads?.length === 1}
              onClick={() => skip(id === "next" ? 1 : -1)}
            />
          );
        })}
      </nav>
    </section>
  );
}

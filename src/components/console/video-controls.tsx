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
import { shot, tvGlass, tvKeys, tvKeyY } from "./views";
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
  video,
  watch,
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
  video: number | null;
  watch: (video: number | null) => void;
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
  const watching = video !== null;
  const { unit, dy } = shot("videos", layout);
  const upload = watching ? uploads?.[video] : undefined;
  // Start fetching during the camera move. Keep the CD playing if there
  // are no uploads and we can only link to the channel.
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/videos?channel=" + encodeURIComponent(channel.handle), {
      signal: request.signal,
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (!request.signal.aborted) setFeed({ index, uploads: list });
      })
      .catch(() => {
        if (!request.signal.aborted) setFeed({ index, uploads: [] });
      });
    return () => request.abort();
  }, [channel, index]);
  useEffect(() => {
    if (visible && upload) player.current?.pause();
  }, [visible, upload, player]);

  const skip = useCallback(
    (step: number) => {
      if (video !== null && uploads?.length) {
        watch((video + step + uploads.length) % uploads.length);
      } else {
        watch(null);
        tune((index + step + channels.length) % channels.length);
      }
    },
    [video, uploads, watch, tune, index],
  );

  useEffect(() => {
    if (!visible) return;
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
  }, [visible, skip]);

  if (!visible) return null;
  return (
    <section
      aria-label={channel.name + " TV"}
      className={styles.tv}
      style={{ top: layout.height / 2 + dy }}
    >
      <div
        className={styles.tube}
        style={{
          width: unit * tvGlass.width,
          height: unit * tvGlass.height,
          top: -unit * tvGlass.y,
        }}
      >
        {!watching && uploads?.length !== 0 ? (
          <button
            className={styles.watch}
            aria-label={"Watch " + channel.name}
            onClick={() => watch(0)}
          />
        ) : upload ? (
          <VideoPlayer key={upload.id} upload={upload} sound={sound} />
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
      <nav aria-label="TV controls">
        {tvKeys.map((key) => {
          const { id, x, width } = key;
          const label =
            id === "previous" || id === "next"
              ? key.label + (upload ? " video" : " channel")
              : key.label;
          const name = "tv-" + id;
          const target = {
            "aria-label": label,
            title: label,
            style: {
              left: x * unit,
              top: -tvKeyY * unit,
              width: Math.max(40, (width + 0.09) * unit),
              height: 0.84 * unit,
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
              disabled={id !== "power" && !!upload && uploads?.length === 1}
              onClick={
                id === "power" ? back : () => skip(id === "next" ? 1 : -1)
              }
            />
          );
        })}
      </nav>
    </section>
  );
}

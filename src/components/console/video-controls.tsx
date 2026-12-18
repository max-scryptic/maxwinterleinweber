import { useEffect, useState, useRef } from "react";
import { ArrowUpRight, Eject, Play, SkipBack, SkipForward } from "lucide-react";
import type { Upload } from "@/lib/uploads";
import { channels } from "@/lib/channels";
import { Spinner } from "../ui/spinner";
import type { Layout } from "./placement";
import { lcdY, lcdWidth, lcdHeight, playbackShot } from "./tapes";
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
  layout,
  eject,
  onPlay,
  sound,
}: {
  sound: boolean;
  index: number;
  layout: Layout;
  eject: () => void;
  onPlay: () => void;
}) {
  const channel = channels[index];
  const [uploads, setUploads] = useState<Upload[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { unit, dy } = playbackShot(layout);
  const upload = uploads?.[current];
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/videos?channel=" + encodeURIComponent(channel.handle), {
      signal: request.signal,
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (!request.signal.aborted) setUploads(list);
      })
      .catch(() => {
        if (!request.signal.aborted) setUploads([]);
      });
    return () => request.abort();
  }, [channel]);
  function skip(step: number) {
    if (uploads?.length)
      setCurrent((current + step + uploads.length) % uploads.length);
  }
  return (
    <section
      aria-label={channel.name + " camcorder"}
      className={styles.lcd}
      style={{
        width: unit * lcdWidth,
        top: layout.height / 2 + dy - unit * (lcdY + lcdHeight / 2),
        height: unit * lcdHeight,
      }}
    >
      {playing && upload ? (
        <VideoPlayer key={upload.id} sound={sound} upload={upload} />
      ) : (
        <div className={styles.standby}>
          <small>
            SP ▶ &nbsp; TAPE 0{index + 1} &nbsp; / &nbsp;{" "}
            {channel.topic.toUpperCase()}
          </small>
          <div
            style={{ backgroundImage: 'url("' + channel.avatar.src + '")' }}
          />
          <strong>{channel.name}</strong>
          {upload?.title && (
            <span title={upload.title} aria-live="polite">
              {upload.title}
            </span>
          )}
          {uploads === null ? (
            <Spinner aria-label="Loading uploads" />
          ) : upload ? (
            <button
              onClick={() => {
                onPlay();
                setPlaying(true);
              }}
            >
              <Play size={16} /> Play video {current + 1} / {uploads.length}
            </button>
          ) : (
            <a href={channel.href + "/videos"} target="_blank" rel="noreferrer">
              Browse videos on YouTube <ArrowUpRight size={17} />
            </a>
          )}
        </div>
      )}
      <nav aria-label="Camcorder controls">
        <button
          aria-label="Previous video"
          disabled={!uploads || uploads.length < 2}
          onClick={() => skip(-1)}
        >
          <SkipBack />
        </button>
        <button
          aria-label="Next video"
          disabled={!uploads || uploads.length < 2}
          onClick={() => skip(1)}
        >
          <SkipForward />
        </button>
        <a href={channel.href} target="_blank" rel="noreferrer">
          Channel <ArrowUpRight />
        </a>
        <button onClick={eject} aria-label="Eject tape">
          <Eject /> Eject
        </button>
      </nav>
    </section>
  );
}

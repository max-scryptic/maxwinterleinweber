"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Track } from "@/lib/music";
import type { Day } from "@/lib/github";
import { useWalkShortcut, type WalkEntry } from "./console/walk-shortcut";
import { viewFromSearch, visit } from "./console/studio-url";
import { PixelWipe, StudioLoader } from "./studio-transition";
import { DisplayControls, ViewContext } from "./view-mode";
import styles from "./console/console.module.css";

const Console = dynamic(
  () => import("./console/console").then((module) => module.Console),
  { ssr: false },
);

type PortfolioProps = {
  tracks: Track[];
  pixelFont: string;
  days: Day[];
};

export type StudioProps = PortfolioProps & {
  walkEntry: WalkEntry;
  ready: boolean;
  onReady: () => void;
};

// Keep the view switch accessible if a model download or WebGL setup fails.
class StudioBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p
        role="alert"
        className="grid h-full place-items-center px-6 text-center text-orange-100"
      >
        The studio couldn’t load. Choose Static to browse the portfolio.
      </p>
    ) : (
      this.props.children
    );
  }
}

export function PortfolioView({
  children,
  ...props
}: PortfolioProps & { children: ReactNode }) {
  // A visit starts on the static site unless the link names a stop in the
  // studio. Only mount one portfolio at a time, changing it while the pixels
  // cover the screen.
  const [phase, setPhase] = useState<
    | "static"
    | "unavailable"
    | "enter"
    | "loading"
    | "reveal"
    | "3d"
    | "exit"
    | "return"
  >("static");
  const studio =
    phase === "loading" ||
    phase === "reveal" ||
    phase === "3d" ||
    phase === "exit";
  const mode = studio
    ? "3d"
    : phase === "unavailable"
      ? "unavailable"
      : "static";
  const walkEntry: WalkEntry = useRef(null);
  useWalkShortcut(
    walkEntry,
    phase === "static" || phase === "enter" || phase === "loading",
    () => {
      if (phase === "static") choose(true);
    },
  );
  function choose(model: boolean) {
    if (model === studio) return;
    if (change(model)) visit(model ? "room" : null);
  }
  // Returns whether the view is on its way, without touching the address.
  function change(model: boolean, instant = false) {
    if (!model) walkEntry.current = null;
    // The loader already covers the screen if the visitor cancels mid-load.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!model && (reduced || phase === "loading")) {
      setPhase(reduced ? "static" : "return");
      return true;
    }
    if (model) {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) {
        walkEntry.current = null;
        setPhase("unavailable");
        return false;
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    setPhase(model ? (reduced || instant ? "loading" : "enter") : "exit");
    return true;
  }
  // Follow the address on arrival and on Back or Forward. A move made during
  // a transition is picked up when that transition settles.
  const follow = useEffectEvent((instant: boolean) => {
    const linked = viewFromSearch(window.location.search) !== null;
    if (phase === "static" && linked) change(true, instant);
    else if (studio && phase !== "exit" && !linked) change(false);
  });
  const arrived = useRef(false);
  useEffect(() => {
    follow(!arrived.current);
    arrived.current = true;
  }, [phase]);
  useEffect(() => {
    const move = () => follow(false);
    window.addEventListener("popstate", move);
    return () => window.removeEventListener("popstate", move);
  }, []);
  return (
    <ViewContext.Provider value={{ mode, choose }}>
      {studio ? (
        <main
          className={styles.frame}
          aria-label="Max Winter-Leinweber’s studio"
        >
          <DisplayControls className={styles.switches} />
          <StudioBoundary>
            <Console
              {...props}
              walkEntry={walkEntry}
              ready={phase !== "loading"}
              onReady={() =>
                setPhase((current) =>
                  current === "loading" ? "reveal" : current,
                )
              }
            />
            {phase === "loading" && <StudioLoader font={props.pixelFont} />}
          </StudioBoundary>
        </main>
      ) : (
        children
      )}
      {(phase === "enter" ||
        phase === "exit" ||
        phase === "reveal" ||
        phase === "return") && <PixelWipe phase={phase} advance={setPhase} />}
    </ViewContext.Provider>
  );
}

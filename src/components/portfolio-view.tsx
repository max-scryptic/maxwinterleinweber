"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import type { Track } from "@/lib/music";
import type { Day } from "@/lib/github";
import { StudioLoader } from "./scene-loader";
import { DisplayControls, use3D } from "./view-mode";
import styles from "./console/console.module.css";

const Console = dynamic(
  () => import("./console/console").then((module) => module.Console),
  { ssr: false, loading: StudioLoader },
);

export type StudioProps = {
  tracks: Track[];
  pixelFont: string;
  days: Day[];
  activity: ReactNode;
  videos: ReactNode;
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
}: StudioProps & { children: ReactNode }) {
  if (!use3D()) return children;
  return (
    <main className={styles.frame} aria-label="Max Winter-Leinweber’s studio">
      <DisplayControls className={styles.switches} />
      <StudioBoundary>
        <Console {...props} />
      </StudioBoundary>
    </main>
  );
}

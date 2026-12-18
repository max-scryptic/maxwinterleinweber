"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Track } from "@/lib/music";
import { StudioLoader } from "./scene-loader";
import { use3D } from "./view-mode";
import styles from "./console/console.module.css";

const Console = dynamic(
  () => import("./console/console").then((module) => module.Console),
  { ssr: false, loading: StudioLoader },
);

export function ProjectView({
  children,
  ...props
}: {
  children: ReactNode;
  tracks: Track[];
  pixelFont: string;
}) {
  const model = use3D();
  const frame = useRef<HTMLDivElement>(null);
  const [visited, setVisited] = useState(false);

  // Keep the studio out of the portrait's initial loading budget.
  useEffect(() => {
    if (!model || visited || !frame.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisited(true);
        observer.disconnect();
      },
      { rootMargin: "600px" },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [model, visited]);

  if (!model) return children;

  return (
    <div className={styles.frame} ref={frame}>
      {visited ? <Console {...props} /> : <StudioLoader />}
    </div>
  );
}

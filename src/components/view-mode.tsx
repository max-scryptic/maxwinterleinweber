"use client";

import { Box, Grid3X3 } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

import { ThemeToggle } from "./theme-toggle";

// The server always serves the lightweight portfolio. Check WebGL only when
// someone chooses 3D, including on a return visit with a saved preference.
const key = "portfolio-view";
type View = "static" | "3d" | "unavailable";
let view: View = "static";
let initialized = false;
let supported: boolean | undefined;
const listeners = new Set<() => void>();

function select(model: boolean) {
  if (model && supported === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2");
    supported = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  view = model ? (supported ? "3d" : "unavailable") : "static";
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  if (!initialized) {
    initialized = true;
    try {
      if (localStorage.getItem(key) === "3d") select(true);
    } catch {
      // A private window can disallow access to storage.
    }
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function useView() {
  return useSyncExternalStore(
    subscribe,
    () => view,
    () => "static" as const,
  );
}

export function use3D() {
  return useView() === "3d";
}

export function StaticOnly({ children }: { children: ReactNode }) {
  return use3D() ? null : children;
}

export function WorkLink({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <a className={className} href={use3D() ? "#projects" : "#services"}>
      {children}
    </a>
  );
}

function choose(model: boolean) {
  select(model);
  try {
    localStorage.setItem(key, view === "3d" ? "3d" : "static");
  } catch {
    // The in-memory choice still works for this visit.
  }
}

export function DisplayControls({ className = "" }: { className?: string }) {
  const mode = useView();
  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <div
          role="group"
          aria-label="Portfolio view"
          className="inline-flex items-center rounded-full border border-border bg-card p-1"
        >
          {(["Static", "3D"] as const).map((label) => {
            const model = label === "3D";
            const Icon = model ? Box : Grid3X3;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={(mode === "3d") === model}
                onClick={() => choose(model)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <Icon aria-hidden className="size-3.5" />
                {label}
              </button>
            );
          })}
        </div>
        <ThemeToggle />
      </div>
      {mode === "unavailable" && (
        <p
          role="status"
          className="mt-2 max-w-56 text-sm text-muted-foreground"
        >
          3D requires WebGL 2. Showing the static portfolio.
        </p>
      )}
    </div>
  );
}

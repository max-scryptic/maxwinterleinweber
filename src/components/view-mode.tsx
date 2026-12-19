"use client";

import { Box, Grid3X3 } from "lucide-react";
import { createContext, useContext } from "react";

import { ThemeToggle } from "./theme-toggle";

export const ViewContext = createContext<{
  mode: "static" | "3d" | "unavailable";
  choose: (model: boolean) => void;
}>({ mode: "static", choose: () => {} });

export function use3D() {
  return useContext(ViewContext).mode === "3d";
}

export function DisplayControls({ className = "" }: { className?: string }) {
  const { mode, choose } = useContext(ViewContext);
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

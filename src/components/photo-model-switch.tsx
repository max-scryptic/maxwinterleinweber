import { Box, Camera } from "lucide-react";

export type Mode = "photo" | "model";

function segment(active: boolean) {
  return `inline-flex h-8 items-center gap-1.5 rounded-[0.1875rem] px-3.5 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-foreground focus-visible:outline-none ${
    active
      ? "bg-primary text-primary-foreground"
      : "text-muted-foreground hover:text-foreground"
  }`;
}

export function PhotoModelSwitch({
  label,
  mode,
  choose,
  prefetch,
}: {
  label: string;
  mode: Mode;
  choose: (mode: Mode) => void;
  prefetch?: () => void;
}) {
  const model = mode === "model";
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-[0.3125rem] border border-border bg-card p-1 shadow-xs"
    >
      <button
        type="button"
        aria-pressed={!model}
        onClick={() => choose("photo")}
        className={segment(!model)}
      >
        <Camera aria-hidden="true" className="size-4" />
        Photo
      </button>
      <button
        type="button"
        aria-pressed={model}
        onClick={() => choose("model")}
        onPointerEnter={prefetch}
        onFocus={prefetch}
        className={segment(model)}
      >
        <Box aria-hidden="true" className="size-4" />
        3D model
      </button>
    </div>
  );
}

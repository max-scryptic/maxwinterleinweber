import { Spinner } from "./ui/spinner";

export function SceneLoader({
  label,
  className = "",
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-sm font-medium ${className}`}
    >
      <Spinner aria-hidden className="size-8 motion-reduce:animate-none" />
      {label}
    </div>
  );
}

export function StudioLoader() {
  return <SceneLoader label="Loading studio…" className="text-orange-200" />;
}

export function PortraitLoader() {
  return (
    <SceneLoader
      label="Loading portrait…"
      className="text-white drop-shadow-md"
    />
  );
}

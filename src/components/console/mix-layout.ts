import { effectValue, type Effect } from "./spectrum";

export const strips = [
  { id: "low", label: "Low pass", x: -0.99, accent: "#6fffd8" },
  { id: "high", label: "High pass", x: -0.33, accent: "#88caff" },
  { id: "bass", label: "Bass", x: 0.33, accent: "#ffaf5c" },
  { id: "echo", label: "Echo", x: 0.99, accent: "#ed9fff" },
] as const;
export const switches = [
  { id: "reset", label: "Reset effects", x: 0.47 },
  { id: "rave", label: "Rave mode", x: 1.02 },
] as const;
export const switchZ = -0.747;
export const faderStart = 0.57,
  faderTravel = 0.67;
export function faderZ(value: number) {
  return faderStart - (faderTravel * value) / 100;
}
export function readout(id: Effect, value: number) {
  if (!value) return "OFF";
  const amount = effectValue(id, value);
  if (id === "echo") return Math.round(amount * 100) + "%";
  if (id === "bass") return "+" + amount.toFixed(1) + " dB";
  return amount >= 1000
    ? (amount / 1000).toFixed(1) + " kHz"
    : Math.round(amount) + " Hz";
}

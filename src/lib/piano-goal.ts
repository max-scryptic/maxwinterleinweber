/*
 * A new Steinway Model D, the concert grand and the top of the range, at the
 * top of its 2026 UK price range (£200,000 to £250,000+).
 */
export const TARGET = 250_000;

// Where the count started: £80,000 of debt to clear before saving begins.
export const START = -80_000;

// Where things stand now. Move this as the debt is paid and the savings grow.
export const CURRENT = -80_000;

// What one block of the bar is worth.
export const BLOCK = 10_000;

export const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

// Short form for the markers under the bar: -£80k, £0, £250k.
export const short = (value: number) =>
  `${value < 0 ? "-" : ""}£${Math.abs(value) / 1000}${value === 0 ? "" : "k"}`;

export function assemblyProgress(preview: number | null) {
  return preview === null ? 1 : Math.max(0, preview) / TARGET;
}

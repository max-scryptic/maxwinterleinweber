import type { View } from "./views";

// The address names each stop in the studio, so Back retraces the visit and
// any stop can be shared. No view in the address means the static page.
const slugs: Record<View, string> = {
  room: "room",
  about: "about",
  badge: "badge",
  head: "head",
  torso: "torso",
  full: "full",
  window: "city",
  desk: "desk",
  player: "cd-player",
  mixer: "mixer",
  videos: "videos",
  piano: "piano",
  score: "sheet-music",
  "page-1": "page-1",
  "page-2": "page-2",
  savings: "piano-fund",
  activity: "github",
};

export function viewFromSearch(search: string): View | null {
  const slug = new URLSearchParams(search).get("view")?.toLowerCase();
  const match = Object.entries(slugs).find(([, name]) => name === slug);
  return match ? (match[0] as View) : null;
}

// Keep any other parameters, such as campaign tags on a shared link.
export function searchFor(view: View | null, search: string) {
  const params = new URLSearchParams(search);
  if (view) params.set("view", slugs[view]);
  else params.delete("view");
  const query = params.toString();
  return query && "?" + query;
}

// Count the entries so an intercepted Back or Forward can be undone in
// whichever direction it went.
export function historyDepth(state: unknown = window.history.state) {
  const depth = (state as { studio?: unknown } | null)?.studio;
  return typeof depth === "number" ? depth : 0;
}

export function visit(view: View | null, replace = false) {
  const { pathname, search } = window.location;
  const url = pathname + searchFor(view, search);
  const depth = historyDepth();
  // Next adds its router state to both calls and handles popstate itself.
  if (replace) window.history.replaceState({ studio: depth }, "", url);
  else window.history.pushState({ studio: depth + 1 }, "", url);
}

import viewlio from "@/assets/work/viewlio.webp";
import metrics from "@/assets/work/prettymetrics.webp";
import until from "@/assets/work/until-then.webp";
import reel from "@/assets/work/reelestate.webp";
import alarm from "@/assets/work/get-out-of-bed.webp";

export const projects = [
  {
    name: "Viewlio",
    description: "AI analytics for YouTube creators",
    url: "https://www.viewlio.cc",
    image: viewlio,
    color: "#2051dc",
    highlight: "#76caff",
  },
  {
    name: "The Marketing Arena",
    description: "Marketing, as a game",
    url: "https://www.themarketingarena.cc",
    image: null,
    color: "#3c1364",
    highlight: "#c362ff",
  },
  {
    name: "Pretty Metrics",
    description: "Shareable revenue charts",
    url: "https://www.prettymetrics.cc",
    image: metrics,
    color: "#7431df",
    highlight: "#fd99da",
  },
  {
    name: "UntilThen",
    description: "Event time capsules",
    url: "https://www.until-then.cc",
    image: until,
    color: "#008070",
    highlight: "#a8ec83",
  },
  {
    name: "ReelEstate",
    description: "AI video for estate agents",
    url: "https://reelestate.cc",
    image: reel,
    color: "#b7283e",
    highlight: "#ff9479",
  },
  {
    name: "Get Out Of Bed",
    description: "Alarm clock for Android",
    url: "https://getoutofbed.app",
    image: alarm,
    color: "#e9540d",
    highlight: "#ffda45",
  },
];

export const number = (index: number) => String(index + 1).padStart(2, "0");

// Shared artwork for the 3D cartridge and the accessible fallback.
export function sticker(index: number) {
  const { color, highlight } = projects[index];
  const mark = [
    '<path d="M-44 -33H-22L0 9 22 -33H44L9 32Q0 46 -9 32Z"/>',
    '<path fill="#ffe593" fill-rule="evenodd" d="M-24 -36H24V-28H34V-18H42V18H24V34H14V23H6V34H-6V23H-14V34H-24V18H-42V-18H-34V-28H-24ZM-30 -11V5H-10V-11ZM10 -11V5H30V-11Z"/>',
    '<path d="M-37 28V4H-18V28ZM-9 28V-14H10V28ZM19 28V-33H38V28Z"/>',
    '<path d="M-38 -28Q-38 -34 -30 -34H30Q38 -34 38 -26V13Q38 23 28 23H-10L-30 38V23Q-38 23 -38 13Z"/><path d="M-14 -5L-4 5 17 -15" fill="none" stroke="#087567" stroke-width="8"/>',
    '<path fill-rule="evenodd" d="M-39 32V-6L0 -38 39 -6V32ZM-10 -12V20L16 4Z"/>',
    '<circle r="29" fill="none" stroke="white" stroke-width="9"/><path d="M-40 -16Q-47 -44 -16 -39ZM40 -16Q47 -44 16 -39ZM-3 -18H4V-1L16 6 12 12 -3 3Z"/>',
  ][index];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 150" width="520" height="300">
    <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${highlight}"/><stop offset=".72" stop-color="${color}"/></linearGradient></defs>
    <rect width="260" height="150" fill="url(#g)"/>
    <g fill="${color}" opacity=".48"><path d="M0 0H44L0 106ZM0 150L76 0H92L24 150ZM46 150L110 0H115L62 150Z"/></g>
    <g fill="${highlight}" opacity=".5"><path d="M260 150H224L260 50ZM260 0L190 150H175L240 0ZM222 0L158 150H151L210 0Z"/></g>
    <g fill="white" transform="translate(130 58) scale(.95)">${mark}</g>
    <text x="12" y="22" font-family="monospace" font-size="16" font-weight="bold" fill="white">${number(index)}</text>
    <rect y="106" width="260" height="44" fill="#000" opacity=".38"/>
    <text x="130" y="136" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="${Math.min(27, Math.floor(425 / projects[index].name.length))}" fill="white">${projects[index].name}</text>
  </svg>`;
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(svg).replaceAll("(", "%28").replaceAll(")", "%29")
  );
}

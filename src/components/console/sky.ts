// What the city looks like from the window: the height of the sun where the
// visitor is, and the weather there.
export type Phase = "sunrise" | "day" | "sunset" | "night";
export type Weather = {
  kind: "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";
  // How hard it is falling, from 0 to 1.
  strength: number;
  label: string;
};
export type Place = { latitude: number; longitude: number };
// The reply from /api/weather. Either part is null when it isn't known.
export type Conditions = { place: Place | null; weather: Weather | null };
export type Sky = { phase: Phase; weather: Weather | null };

const { sin, cos, asin, atan2 } = Math;
const degree = Math.PI / 180;

// Height of the sun in degrees and whether it is still climbing. Accurate to
// a fraction of a degree, which is a minute or two of twilight.
export function sun(date: Date, { latitude, longitude }: Place) {
  const days = date.getTime() / 86400000 - 10957.5;
  const anomaly = (357.529 + 0.98560028 * days) * degree;
  const ecliptic =
    (280.459 +
      0.98564736 * days +
      1.915 * sin(anomaly) +
      0.02 * sin(2 * anomaly)) *
    degree;
  const tilt = 23.439 * degree;
  const declination = asin(sin(tilt) * sin(ecliptic));
  const ascension = atan2(cos(tilt) * sin(ecliptic), cos(ecliptic));
  const hour =
    ((18.697374558 + 24.06570982441908 * days) * 15 + longitude) * degree -
    ascension;
  const height = asin(
    sin(latitude * degree) * sin(declination) +
      cos(latitude * degree) * cos(declination) * cos(hour),
  );
  return { height: height / degree, rising: sin(hour) < 0 };
}

// A VPN can put the visitor on another continent. Believe their clock.
function agrees(date: Date, place: Place) {
  const clock = -date.getTimezoneOffset() / 60;
  const apart = (((place.longitude / 15 - clock) % 24) + 36) % 24;
  return Math.abs(apart - 12) < 3.5;
}

export function phaseAt(date: Date, place: Place | null): Phase {
  if (place && agrees(date, place)) {
    const { height, rising } = sun(date, place);
    if (height > 5) return "day";
    if (height < -6) return "night";
    return rising ? "sunrise" : "sunset";
  }
  const hour = date.getHours();
  if (hour < 6 || hour >= 20) return "night";
  if (hour < 8) return "sunrise";
  return hour < 18 ? "day" : "sunset";
}

// The light and dark button turns the sky to its opposite.
export function opposite(phase: Phase): Phase {
  return phase === "night" ? "sunset" : "night";
}

export function overcast(weather: Weather | null) {
  return !!weather && weather.kind !== "clear";
}

// WMO weather codes, as sent by Open-Meteo.
const codes: [codes: number[], weather: Weather][] = [
  [[0, 1], { kind: "clear", strength: 0, label: "Clear skies" }],
  [[2], { kind: "clear", strength: 0, label: "Some cloud" }],
  [[3], { kind: "cloudy", strength: 0, label: "Cloudy" }],
  [[45, 48], { kind: "fog", strength: 0, label: "Fog" }],
  [[51, 53, 55, 56, 57], { kind: "rain", strength: 0.35, label: "Drizzle" }],
  [[61, 66, 80], { kind: "rain", strength: 0.6, label: "Light rain" }],
  [[63, 81], { kind: "rain", strength: 0.8, label: "Rain" }],
  [[65, 67, 82], { kind: "rain", strength: 1, label: "Heavy rain" }],
  [[71, 77, 85], { kind: "snow", strength: 0.5, label: "Light snow" }],
  [[73], { kind: "snow", strength: 0.75, label: "Snow" }],
  [[75, 86], { kind: "snow", strength: 1, label: "Heavy snow" }],
  [[95, 96, 99], { kind: "storm", strength: 1, label: "Thunderstorm" }],
];

export function weatherFrom(code: unknown): Weather | null {
  return codes.find(([list]) => list.includes(code as number))?.[1] ?? null;
}

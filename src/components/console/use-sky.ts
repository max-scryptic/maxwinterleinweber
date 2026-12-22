import { useEffect, useMemo, useState } from "react";
import { watchPicks } from "@/lib/theme";
import { opposite, phaseAt, type Conditions, type Sky } from "./sky";

const minute = 60000;

// Follow the real sky for as long as the studio is open.
export function useSky(): Sky {
  const [conditions, setConditions] = useState<Conditions>({
    place: null,
    weather: null,
  });
  const [now, setNow] = useState(() => new Date());
  const [flipped, setFlipped] = useState(false);
  useEffect(() => watchPicks(() => setFlipped((on) => !on)), []);
  useEffect(() => {
    const request = new AbortController();
    let checked = -Infinity;
    async function update() {
      if (document.hidden) return;
      setNow(new Date());
      if (performance.now() - checked < 15 * minute) return;
      checked = performance.now();
      try {
        const reply = await fetch("/api/weather", { signal: request.signal });
        if (!reply.ok) throw new Error("No forecast");
        const next: Conditions = await reply.json();
        // Keep the last known weather if there is no news, and ask again in a
        // minute. The clock carries on without it.
        setConditions((last) => ({
          place: next.place ?? last.place,
          weather: next.weather ?? last.weather,
        }));
        if (next.place && !next.weather) checked = -Infinity;
      } catch {
        checked = -Infinity;
      }
    }
    void update();
    const timer = window.setInterval(update, minute);
    document.addEventListener("visibilitychange", update);
    return () => {
      request.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const real = phaseAt(now, conditions.place);
  const phase = flipped ? opposite(real) : real;
  const { weather } = conditions;
  return useMemo(() => ({ phase, weather }), [phase, weather]);
}

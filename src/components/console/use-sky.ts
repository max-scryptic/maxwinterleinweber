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
        if (reply.ok) setConditions(await reply.json());
      } catch {
        // Keep the last known weather. The clock carries on without it.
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

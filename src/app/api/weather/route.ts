import {
  weatherFrom,
  type Conditions,
  type Place,
} from "@/components/console/sky";

// Vercel adds the approximate city to each request. Round it to about 10 km,
// so neighbours share one forecast and nothing more exact is passed on.
function placeOf(headers: Headers): Place | null {
  const read = (name: string, limit: number) => {
    const text = headers.get("x-vercel-ip-" + name);
    const value = text ? Math.round(Number(text) * 10) / 10 : NaN;
    return Math.abs(value) <= limit ? value : null;
  };
  const latitude = read("latitude", 90),
    longitude = read("longitude", 180);
  return latitude === null || longitude === null
    ? null
    : { latitude, longitude };
}

async function forecast({ latitude, longitude }: Place) {
  try {
    const reply = await fetch(
      "https://api.open-meteo.com/v1/forecast?current=weather_code" +
        `&latitude=${latitude}&longitude=${longitude}`,
      { next: { revalidate: 900 }, signal: AbortSignal.timeout(4000) },
    );
    if (!reply.ok) return null;
    return weatherFrom((await reply.json())?.current?.weather_code);
  } catch {
    return null;
  }
}

// The service turns some requests away when it is busy, so ask twice. The
// window still follows the sun without an answer.
async function weatherAt(place: Place) {
  const weather = await forecast(place);
  if (weather) return weather;
  await new Promise((resolve) => setTimeout(resolve, 600));
  return forecast(place);
}

export async function GET(request: Request) {
  const place = placeOf(request.headers);
  const conditions: Conditions = {
    place,
    weather: place && (await weatherAt(place)),
  };
  // The answer depends on who is asking, so only their browser may keep it.
  // Never keep a missing forecast, so the next request can find one.
  const missing = place && !conditions.weather;
  return Response.json(conditions, {
    headers: {
      "Cache-Control": missing ? "no-store" : "private, max-age=600",
    },
  });
}

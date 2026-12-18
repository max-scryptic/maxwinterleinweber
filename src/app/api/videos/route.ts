import { channels } from "@/lib/channels";
import { channelId, videos } from "@/lib/uploads";

async function read(url: string, revalidate: number) {
  const result = await fetch(url, {
    next: { revalidate },
    signal: AbortSignal.timeout(4500),
  });
  if (!result.ok) throw new Error("YouTube unavailable");
  return result.text();
}

export async function GET(request: Request) {
  const handle = new URL(request.url).searchParams.get("channel");
  const channel = channels.find((entry) => entry.handle === handle);
  if (!channel) return Response.json([], { status: 404 });
  try {
    const id = channelId(await read(channel.href, 86400));
    if (id) {
      const uploads = videos(
        await read(
          "https://www.youtube.com/feeds/videos.xml?channel_id=" + id,
          3600,
        ),
      );
      return Response.json(uploads, {
        headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
      });
    }
  } catch {
    // The camcorder can still link to the channel when the feed is unavailable.
  }
  return Response.json([], {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
}

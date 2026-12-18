// Only accept channel identifiers from the handle page's own metadata.
// Links elsewhere in the page can point to other creators.
export function channelId(html: string) {
  return (
    html.match(/feeds\/videos\.xml\?channel_id=(UC[\w-]{22})(?![\w-])/)?.[1] ??
    html.match(
      /(?:"externalId"\s*:\s*"|itemprop="channelId" content=")(UC[\w-]{22})"/,
    )?.[1]
  );
}

export type Upload = { id: string; title: string };

export function videos(feed: string) {
  const uploads = new Map<string, Upload>();
  for (const [entry] of feed.matchAll(/<entry>[\s\S]*?<\/entry>/g)) {
    const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
    if (!id || uploads.has(id)) continue;
    const title = entry.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    uploads.set(id, {
      id,
      title: title
        .replaceAll("&quot;", '"')
        .replaceAll("&apos;", "'")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&"),
    });
    if (uploads.size === 15) break;
  }
  return Array.from(uploads.values());
}

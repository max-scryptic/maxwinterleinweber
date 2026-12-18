import test from "node:test";
import assert from "node:assert/strict";
import { channelId, videos } from "../src/lib/uploads.ts";
import { lots, timeline } from "../src/components/console/city-layout.ts";

test("the public feed supplies unique, valid YouTube IDs only", () => {
  const id = "UC" + "a".repeat(22);
  assert.equal(
    channelId(
      '<link rel="alternate" href="https://www.youtube.com/feeds/videos.xml?channel_id=' +
        id +
        '">',
    ),
    id,
  );
  assert.equal(channelId('{"externalId":"' + id + '"}'), id);
  assert.equal(channelId("<html>Unavailable</html>"), undefined);
  assert.deepEqual(
    videos(
      ["ab_Cdef-ghI", "ab_Cdef-ghI", "../../injection", "12345678901"]
        .map(
          (v) =>
            "<entry><yt:videoId>" +
            v +
            "</yt:videoId><title>A &amp; B</title></entry>",
        )
        .join(""),
    ),
    [
      { id: "ab_Cdef-ghI", title: "A & B" },
      { id: "12345678901", title: "A & B" },
    ],
  );
});
const days = Array.from({ length: 366 }, (_, i) => ({
  date: new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10),
  count: i,
  level: Math.floor(i / 80),
}));
test("each day has a distinct lot and greater counts make taller towers", () => {
  const { buildings } = lots(days);
  assert.equal(
    new Set(buildings.map((b) => b.x + "," + b.z)).size,
    days.length,
  );
  assert.ok(
    buildings.every((b, i) => !i || b.height > buildings[i - 1].height),
  );
  assert.equal(lots([]).buildings.length, 0);
  assert.ok(Number.isFinite(lots([days[0]]).buildings[0].height));
});
test("hovering does not move the time-lapse and scrubbing pauses it", () => {
  const clock = timeline(days);
  clock.toggle();
  assert.equal(clock.get().index, 0);
  clock.advance(87);
  clock.pick(43);
  assert.deepEqual(clock.get(), { index: 87, playing: true, selected: 43 });
  clock.seek(81);
  assert.deepEqual(clock.get(), { index: 81, playing: false, selected: null });
  clock.toggle();
  clock.advance(400);
  assert.deepEqual(clock.get(), { index: 365, playing: false, selected: null });
});

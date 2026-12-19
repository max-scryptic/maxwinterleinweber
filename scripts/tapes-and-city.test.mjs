import test from "node:test";
import assert from "node:assert/strict";
import { channelId, videos } from "../src/lib/uploads.ts";
import { arrangement } from "../src/components/console/placement.ts";
import { skylineFrame } from "../src/components/console/views.ts";
import {
  streetView,
  streetLevel,
  turnPage,
} from "../src/components/console/city-layout.ts";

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

const desktop = skylineFrame(arrangement(1440, 900));
const phone = skylineFrame(arrangement(390, 844));
const latest = { offset: 0, day: null };

test("the window opens on the most recent dates and every date is reachable in both directions", () => {
  assert.equal(desktop.count, 14);
  assert.equal(phone.count, 7);
  for (const frame of [desktop, phone]) {
    let street = streetView(days, frame, latest);
    assert.deepEqual(
      street.buildings.map((b) => b.day),
      days.slice(-frame.count),
    );
    const seen = new Set();
    const offsets = [];
    for (;;) {
      offsets.push(street.offset);
      assert.equal(new Set(street.buildings.map((b) => b.x)).size, frame.count);
      for (const b of street.buildings) seen.add(b.day.date);
      if (street.offset === street.limit) break;
      const next = turnPage(street, 1);
      assert.ok(next.offset > street.offset);
      street = streetView(days, frame, next);
    }
    assert.equal(seen.size, days.length);
    assert.equal(turnPage(street, 1).offset, street.limit);
    offsets.pop();
    while (offsets.length) {
      street = streetView(days, frame, turnPage(street, -1));
      assert.equal(street.offset, offsets.pop());
    }
    assert.deepEqual(turnPage(street, -1), latest);
  }
});

test("heights use the same scale for the whole year and a selected day survives resizing", () => {
  const recent = streetView(days, desktop, latest);
  const first = recent.buildings[0];
  const selection = { offset: 0, day: first.day.date };
  const narrow = streetView(days, phone, selection);
  assert.equal(narrow.selected.day.date, first.day.date);
  assert.equal(narrow.selected.height, first.height);
  assert.equal(turnPage(narrow, 1).day, null);
  const early = streetView(days, desktop, { offset: days.length, day: null });
  assert.ok(early.buildings[0].height > 0);
  assert.ok(early.buildings.at(-1).height < first.height);
  assert.ok(
    early.buildings.every((b, i, a) => !i || b.height > a[i - 1].height),
  );
  assert.equal(early.buildings[1].label, "2 Jan 2024, 1 contribution");
});

test("edge and peak rooftop signs fit below the transom and inside the glass", () => {
  for (const frame of [desktop, phone, skylineFrame(arrangement(844, 390))]) {
    const street = streetView(days, frame, latest);
    for (const b of street.buildings) {
      assert.ok(
        Math.abs(b.signX) + frame.billboard / 2 <= frame.street / 2 + 1e-6,
      );
      assert.ok(streetLevel + b.height + 0.68 + 0.32 * frame.billboard < 11.44);
    }
  }
});

test("empty and inactive feeds never invent activity", () => {
  const empty = streetView([], phone, latest);
  assert.deepEqual(empty.buildings, []);
  assert.equal(empty.range, "");
  assert.equal(empty.total, 0);
  const quiet = streetView([days[0]], desktop, latest);
  assert.ok(Number.isFinite(quiet.buildings[0].height));
  assert.equal(quiet.buildings[0].label, "1 Jan 2024, 0 contributions");
  assert.equal(quiet.buildings[0].x, 0);
  assert.equal(quiet.limit, 0);
});

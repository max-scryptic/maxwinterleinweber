import test from "node:test";
import assert from "node:assert/strict";
import { channelId, videos } from "../src/lib/uploads.ts";
import {
  modelView,
  pageSize,
  turnPage,
} from "../src/components/console/model-layout.ts";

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

const latest = { offset: 0, day: null };

test("the model holds four streets of seven unique plots and covers the whole year", () => {
  let model = modelView(days, latest);
  assert.equal(pageSize, 28);
  assert.deepEqual(
    model.buildings.map((b) => b.day),
    days.slice(-pageSize),
  );
  const seen = new Set();
  const offsets = [];
  for (;;) {
    offsets.push(model.offset);
    assert.equal(
      new Set(model.buildings.map((b) => [b.x, b.z].join())).size,
      pageSize,
    );
    assert.equal(new Set(model.buildings.map((b) => b.z)).size, 4);
    assert.equal(new Set(model.buildings.map((b) => b.x)).size, 7);
    for (const b of model.buildings) seen.add(b.day.date);
    if (model.offset === model.limit) break;
    const next = turnPage(model, 1);
    assert.ok(next.offset > model.offset);
    model = modelView(days, next);
  }
  assert.equal(seen.size, days.length);
  assert.equal(turnPage(model, 1).offset, model.limit);
  offsets.pop();
  while (offsets.length) {
    model = modelView(days, turnPage(model, -1));
    assert.equal(model.offset, offsets.pop());
  }
  assert.deepEqual(turnPage(model, -1), latest);
});

test("each day uses the annual scale and selection clears between pages", () => {
  const recent = modelView(days, latest);
  const first = recent.buildings[0];
  const selected = modelView(days, { offset: 0, day: first.day.date });
  assert.equal(selected.selected.label, first.label);
  assert.equal(turnPage(selected, 1).day, null);
  const early = modelView(days, { offset: days.length, day: null });
  assert.ok(early.buildings[0].height > 0);
  assert.ok(early.buildings.at(-1).height < first.height);
  assert.ok(
    early.buildings.every((b, i, a) => !i || b.height > a[i - 1].height),
  );
  assert.equal(early.buildings[1].label, "2 Jan 2024, 1 contribution");
});

test("an empty feed and days without activity never invent contributions", () => {
  const empty = modelView([], latest);
  assert.deepEqual(empty.buildings, []);
  assert.equal(empty.range, "");
  assert.equal(empty.total, 0);
  const quiet = modelView([days[0]], latest);
  assert.ok(Number.isFinite(quiet.buildings[0].height));
  assert.equal(quiet.buildings[0].label, "1 Jan 2024, 0 contributions");
  assert.equal(quiet.limit, 0);
});

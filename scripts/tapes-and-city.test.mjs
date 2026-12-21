import test from "node:test";
import assert from "node:assert/strict";
import { calendarFrame } from "../src/components/console/views.ts";
import { arrangement } from "../src/components/console/placement.ts";
import { channelId, videos } from "../src/lib/uploads.ts";
import { modelView, palette } from "../src/components/console/model-layout.ts";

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

const wide = calendarFrame(arrangement(1280, 820));
const phone = calendarFrame(arrangement(390, 844));

test("the full year runs left to right, Sunday to Saturday, including partial weeks and leap day", () => {
  const model = modelView(days, wide);
  assert.equal(model.columns, 53);
  assert.equal(model.cells.length, 366);
  assert.equal(model.cells[0].row, 1);
  assert.equal(model.cells.at(-1).row, 2);
  assert.equal(model.cells[59].label, "29 Feb 2024, 59 contributions");
  assert.deepEqual(model.months.slice(0, 2), [
    { band: 0, column: 0, name: "Jan" },
    { band: 0, column: 5, name: "Feb" },
  ]);
  assert.equal(model.total, (365 * 366) / 2);
  model.cells.forEach((cell, i) => {
    assert.equal(cell.row, new Date(cell.day.date).getUTCDay());
    assert.ok(palette[cell.day.level]);
    if (i >= 7) {
      assert.equal(cell.z, model.cells[i - 7].z);
      assert.ok(cell.x > model.cells[i - 7].x);
    }
    if (i > 0) assert.ok(cell.height > model.cells[i - 1].height);
  });
});

test("the phone wraps complete weeks into two bands with every date selectable", () => {
  const model = modelView(days, phone);
  assert.equal(model.columns, 27);
  assert.equal(model.cells.length, days.length);
  assert.equal(
    new Set(model.cells.map((c) => [c.x, c.z].join())).size,
    days.length,
  );
  for (const c of model.cells) {
    assert.equal(c.row, new Date(c.day.date).getUTCDay());
    assert.ok(c.band === 0 ? c.z < 0 : c.z > 0);
  }
});

test("a full year stays in date order across both projections and sizes", () => {
  const expected = modelView(days, wide).cells.map((c) => c.label);
  for (const [w, h] of [
    [1280, 820],
    [390, 844],
    [844, 390],
  ]) {
    const layout = arrangement(w, h);
    for (const city of [false, true]) {
      const frame = calendarFrame(layout, city);
      const model = modelView(days, frame);
      assert.deepEqual(
        model.cells.map((c) => c.label),
        expected,
      );
      for (const { x, z, height } of model.cells) {
        assert.ok(height > 0 && height <= frame.tallest);
        assert.ok(
          Math.abs(x) < frame.width / 2 && Math.abs(z) < frame.depth / 2,
        );
      }
    }
  }
});

test("missing dates stay blank and zero contributions remain selectable", () => {
  const empty = modelView([], wide);
  assert.deepEqual(empty.cells, []);
  assert.equal(empty.total, 0);
  const quiet = modelView([days[0], days[8]], wide);
  assert.equal(quiet.cells[0].label, "1 Jan 2024, 0 contributions");
  assert.equal(quiet.cells[1].column, 1);
  assert.equal(quiet.cells[1].row, 2);
  assert.equal(
    modelView([days[1]], wide).cells[0].label,
    "2 Jan 2024, 1 contribution",
  );
});

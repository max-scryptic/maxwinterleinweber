import test from "node:test";
import assert from "node:assert/strict";
import { calendarFrame } from "../src/components/console/views.ts";
import { arrangement } from "../src/components/console/placement.ts";
import { channelId, videos } from "../src/lib/uploads.ts";
import {
  calendarRange,
  modelView,
  visibleOffset,
  palette,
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

function board(days, frame, selection) {
  const range = calendarRange(days, frame);
  return modelView(range, visibleOffset(range, selection));
}

const latest = { offset: 0, day: null };

const wide = calendarFrame(arrangement(1280, 820));
const phone = calendarFrame(arrangement(390, 844));

test("the full year runs left to right, Sunday to Saturday, including partial weeks and leap day", () => {
  const model = board(days, wide, latest);
  assert.equal(model.columns, 53);
  assert.equal(model.limit, 0);
  assert.equal(model.cells.length, 366);
  assert.equal(model.cells[0].row, 1);
  assert.equal(model.cells.at(-1).row, 2);
  assert.equal(model.cells[59].label, "29 Feb 2024, 59 contributions");
  assert.deepEqual(model.months.slice(0, 2), [
    { column: 0, name: "Jan" },
    { column: 5, name: "Feb" },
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

test("the compact board opens on the most recent weeks, pages across the year and back", () => {
  let model = board(days, phone, latest);
  assert.equal(model.columns, 13);
  assert.equal(model.cells.at(-1).day, days.at(-1));
  const seen = new Set();
  const offsets = [];
  for (;;) {
    offsets.push(model.offset);
    for (const cell of model.cells) {
      assert.equal(cell.row, new Date(cell.day.date).getUTCDay());
      seen.add(cell.day.date);
    }
    if (model.offset === model.limit) break;
    const next = turnPage(model, 1);
    assert.ok(next.offset > model.offset);
    model = board(days, phone, next);
  }
  assert.equal(seen.size, days.length);
  assert.equal(turnPage(model, 1).offset, model.limit);
  offsets.pop();
  while (offsets.length) {
    model = board(days, phone, turnPage(model, -1));
    assert.equal(model.offset, offsets.pop());
  }
  assert.deepEqual(turnPage(model, -1), latest);
});

test("selected dates survive resizing and paging clears the selection", () => {
  for (const day of [days[1], days[143], days[365]]) {
    const selection = { offset: 0, day: day.date };
    const narrow = board(days, phone, selection);
    const pinned = narrow.cells.find((cell) => cell.day === day);
    assert.ok(pinned);
    assert.equal(
      pinned.label,
      board(days, wide, selection).cells.find((cell) => cell.day === day).label,
    );
    assert.equal(turnPage(narrow, 1).day, null);
  }
});

test("missing dates stay blank and zero contributions remain selectable", () => {
  const empty = board([], wide, latest);
  assert.deepEqual(empty.cells, []);
  assert.equal(empty.total, 0);
  const quiet = board([days[0], days[8]], phone, latest);
  assert.equal(quiet.cells[0].label, "1 Jan 2024, 0 contributions");
  assert.equal(quiet.cells[1].column, 1);
  assert.equal(quiet.cells[1].row, 2);
  assert.equal(
    board([days[1]], wide, latest).cells[0].label,
    "2 Jan 2024, 1 contribution",
  );
});

test("the skyline pages over the year and pins the same day in the grid", () => {
  for (const [w, h, columns] of [
    [1280, 820, 26],
    [390, 844, 13],
  ]) {
    const layout = arrangement(w, h);
    const city = calendarFrame(layout, true);
    const grid = calendarFrame(layout, false);
    const seen = new Set();
    let view = board(days, city, latest);
    assert.equal(view.columns, columns);
    for (;;) {
      for (const { day, height } of view.cells) {
        seen.add(day);
        assert.ok(height > 0 && height <= city.tallest);
      }
      const date = view.cells[0].day.date;
      const pin = { day: date, offset: view.offset };
      assert.ok(board(days, grid, pin).cells.some((c) => c.day.date === date));
      if (view.offset === view.limit) break;
      view = board(days, city, turnPage(view, 1));
    }
    assert.equal(seen.size, days.length);
  }
});

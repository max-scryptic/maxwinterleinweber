import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { clips, cues } from "../src/components/console/sound-clips.ts";
import { StudioSound } from "../src/components/console/studio-sound.ts";
import {
  searchFor,
  viewFromSearch,
  visit,
} from "../src/components/console/studio-url.ts";
import {
  metre,
  television,
  walkSpace,
} from "../src/components/console/views.ts";
import { Walker } from "../src/components/console/walking.ts";

const views = [
  "room",
  "about",
  "badge",
  "head",
  "torso",
  "full",
  "window",
  "desk",
  "player",
  "mixer",
  "videos",
  "piano",
  "score",
  "page-1",
  "page-2",
  "savings",
  "activity",
];

test("every stop has its own address and unknown ones open the static page", () => {
  const seen = new Set();
  for (const view of views) {
    const search = searchFor(view, "");
    assert.equal(viewFromSearch(search), view);
    seen.add(search);
  }
  assert.equal(seen.size, views.length);
  assert.equal(viewFromSearch("?view=GitHub"), "activity");
  for (const search of ["", "?view=", "?view=attic", "?view=constructor"])
    assert.equal(viewFromSearch(search), null);
  assert.equal(searchFor("desk", "?utm_source=x"), "?utm_source=x&view=desk");
  assert.equal(searchFor(null, "?utm_source=x&view=desk"), "?utm_source=x");
  assert.equal(searchFor(null, "?view=desk"), "");
});

test("history entries are numbered so an intercepted Back can be undone", () => {
  const entries = [];
  const location = { pathname: "/", search: "" };
  const history = {
    state: null,
    pushState(state, _, url) {
      this.state = state;
      location.search = new URL(url, "https://x").search;
      entries.push([state.studio, url]);
    },
    replaceState(state, _, url) {
      entries.pop();
      this.pushState(state, _, url);
    },
  };
  globalThis.window = { location, history };
  try {
    visit("room");
    visit("full");
    visit("head", true);
    visit(null);
    assert.deepEqual(entries, [
      [1, "/?view=room"],
      [2, "/?view=head"],
      [3, "/"],
    ]);
  } finally {
    delete globalThis.window;
  }
});

test("each stride lands two footsteps and the surface follows the floor", () => {
  const walker = new Walker(walkSpace);
  walker.x = 0;
  walker.z = 22;
  const heard = [];
  const stop = walker.onFootfall((surface) => heard.push(surface));
  walker.move(1, 0);
  let distance = 0;
  for (let i = 0; i < 40; i++) {
    const { x, z } = walker;
    walker.step(1 / 60);
    distance += Math.hypot(walker.x - x, walker.z - z);
  }
  assert.ok(Math.abs(heard.length - distance / 4.5) <= 1);
  assert.ok(heard.length > 0);
  walker.move(0, 0);
  const steps = heard.length;
  for (let i = 0; i < 60; i++) walker.step(1 / 60);
  assert.equal(heard.length, steps);

  // The walk from the open floor to the grand ends on its rug.
  heard.length = 0;
  walker.approach("piano");
  for (let i = 0; walker.approaching && i < 900; i++) walker.step(1 / 60);
  assert.ok(heard.includes("rug"));
  heard.length = 0;
  walker.approach("videos");
  for (let i = 0; walker.approaching && i < 900; i++) walker.step(1 / 60);
  assert.equal(walker.crossLegged, 1);
  assert.ok(Math.hypot(walker.x - television.at[0]) < 2 * metre);
  assert.ok(heard.includes("wood"));
  stop();
  heard.length = 0;
  walker.approach("desk");
  for (let i = 0; walker.approaching && i < 900; i++) walker.step(1 / 60);
  assert.equal(heard.length, 0);
});

// Count what reaches the speakers without needing a sound card.
function fakeContext(state = "running") {
  const started = [];
  const param = () => ({
    value: 1,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime(value) {
      this.value = value;
    },
  });
  const node = (kind) => () => ({
    gain: param(),
    playbackRate: param(),
    Q: param(),
    frequency: param(),
    connect: (next) => next,
    start: () => started.push(kind),
    stop() {},
  });
  return {
    started,
    state,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain: node("gain"),
    createBiquadFilter: node("filter"),
    createBufferSource: node("buffer"),
    createBuffer: (_, length) => ({
      getChannelData: () => new Float32Array(length),
    }),
  };
}

// Serve the recordings from public, and wait for all of them to load.
async function withSounds(action) {
  const { fetch } = globalThis;
  globalThis.fetch = async (url) => {
    const data = await readFile(new URL("../public" + url, import.meta.url));
    return new Response(data);
  };
  globalThis.window = { setTimeout: () => 0, clearTimeout() {} };
  globalThis.OfflineAudioContext = class {
    decodeAudioData = async (data) => ({ data });
  };
  try {
    await action(async (fx, ctx) => {
      fx.use(ctx);
      await fx.preload();
    });
  } finally {
    globalThis.fetch = fetch;
    delete globalThis.window;
    delete globalThis.OfflineAudioContext;
  }
}

test("every recording in use is in public/sounds, and none are spare", async () => {
  const files = await readdir(new URL("../public/sounds", import.meta.url));
  assert.deepEqual(
    files.filter((file) => file.endsWith(".mp3")).sort(),
    clips.map((clip) => clip + ".mp3").sort(),
  );
});

test("a missing recording is silent and leaves the others playing", async () => {
  await withSounds(async (open) => {
    const { fetch } = globalThis;
    globalThis.fetch = async (url) =>
      url.includes("/tap.") ? new Response(null, { status: 404 }) : fetch(url);
    const fx = new StudioSound(),
      ctx = fakeContext();
    await open(fx, ctx);
    ctx.started.length = 0;
    fx.play("tap");
    assert.equal(ctx.started.length, 0);
    fx.play("switch");
    assert.equal(ctx.started.length, 1);
  });
});

test("the room is silent with either FX or Sound off", async () => {
  await withSounds(async (open) => {
    const fx = new StudioSound();
    fx.play("tap");
    const ctx = fakeContext();
    await open(fx, ctx);
    const count = (action) => {
      ctx.started.length = 0;
      action();
      return ctx.started.length;
    };
    for (const cue of Object.keys(cues))
      assert.ok(count(() => fx.play(cue)) > 0, cue);
    fx.setAudible({ effects: false });
    for (const cue of Object.keys(cues))
      assert.equal(
        count(() => fx.play(cue)),
        0,
      );
    fx.setAudible({ effects: true, sound: false });
    assert.equal(
      count(() => fx.play("tap")),
      0,
    );
  });
});

test("footsteps wait for the browser to allow sound", async () => {
  await withSounds(async (open) => {
    const fx = new StudioSound();
    const ctx = fakeContext("suspended");
    await open(fx, ctx);
    ctx.started.length = 0;
    fx.step("wood");
    assert.equal(ctx.started.length, 0);
    ctx.state = "running";
    fx.step("wood");
    assert.ok(ctx.started.length > 0);
  });
});

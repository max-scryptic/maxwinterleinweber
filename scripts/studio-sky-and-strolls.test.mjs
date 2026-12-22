import assert from "node:assert/strict";
import { test } from "node:test";
import { arrangement } from "../src/components/console/placement.ts";
import { Sip, sipPose } from "../src/components/console/coffee.ts";
import { savedSwitch, saveSwitch } from "../src/components/console/settings.ts";
import {
  opposite,
  overcast,
  phaseAt,
  sun,
  weatherFrom,
} from "../src/components/console/sky.ts";
import {
  floor,
  grandAt,
  groundPoint,
  project,
  television,
  walkSpace,
} from "../src/components/console/views.ts";
import { Walker } from "../src/components/console/walking.ts";

const london = { latitude: 51.5, longitude: -0.1 };
const sydney = { latitude: -33.9, longitude: 151.2 };
const at = (text) => new Date(text);

test("the sun is where an almanac puts it", () => {
  // Noon heights are 90 minus latitude plus declination.
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.6, `${a} near ${b}`);
  near(sun(at("2026-12-21T12:00:00Z"), london).height, 15.1);
  near(sun(at("2026-06-21T12:02:00Z"), london).height, 61.9);
  near(sun(at("2026-12-22T01:53:00Z"), sydney).height, 79.5);
  // Sunrise in London on 21 December is 08:04 and sunset 15:54.
  near(sun(at("2026-12-21T08:04:00Z"), london).height, -0.8);
  near(sun(at("2026-12-21T15:54:00Z"), london).height, -0.8);
  assert.equal(sun(at("2026-12-21T09:00:00Z"), london).rising, true);
  assert.equal(sun(at("2026-12-21T15:00:00Z"), london).rising, false);
});

// Give a date the clock of another time zone.
function local(text, offset) {
  const date = at(text);
  date.getTimezoneOffset = () => -offset * 60;
  date.getHours = () => (date.getUTCHours() + offset + 24) % 24;
  return date;
}

test("the sky follows the season as well as the clock", () => {
  const winter = (time) => phaseAt(local(`2026-12-21T${time}Z`, 0), london);
  assert.equal(winter("03:00"), "night");
  assert.equal(winter("08:00"), "sunrise");
  assert.equal(winter("12:00"), "day");
  assert.equal(winter("16:00"), "sunset");
  assert.equal(winter("17:30"), "night");
  assert.equal(phaseAt(local("2026-06-21T18:00Z", 1), london), "day");
  assert.equal(phaseAt(local("2026-12-21T01:00Z", 11), sydney), "day");
});

test("without a place, or with one the clock disagrees with, use the hour", () => {
  for (const [hour, phase] of [
    ["03", "night"],
    ["07", "sunrise"],
    ["12", "day"],
    ["19", "sunset"],
    ["22", "night"],
  ]) {
    const date = local(`2026-12-21T${hour}:00Z`, 0);
    assert.equal(phaseAt(date, null), phase);
    // A visitor in London whose traffic comes out in Sydney.
    assert.equal(phaseAt(date, sydney), phase);
  }
  // Either side of the date line is still next door.
  const auckland = { latitude: -36.8, longitude: 174.8 };
  const samoa = { latitude: -13.8, longitude: -171.8 };
  assert.equal(phaseAt(local("2026-12-21T00:00Z", 13), auckland), "day");
  assert.equal(phaseAt(local("2026-12-21T00:00Z", 13), samoa), "day");
});

test("the light button always changes the sky", () => {
  for (const phase of ["sunrise", "day", "sunset", "night"])
    assert.notEqual(opposite(phase) === "night", phase === "night");
});

test("weather codes become the right window", () => {
  const kinds = {
    clear: [0, 1, 2],
    cloudy: [3],
    fog: [45, 48],
    rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82],
    snow: [71, 73, 75, 77, 85, 86],
    storm: [95, 96, 99],
  };
  for (const [kind, codes] of Object.entries(kinds))
    for (const code of codes) {
      const weather = weatherFrom(code);
      assert.equal(weather.kind, kind, String(code));
      assert.equal(weather.strength > 0, "rain snow storm".includes(kind));
      assert.equal(overcast(weather), kind !== "clear");
    }
  for (const code of [undefined, null, "61", 4, NaN])
    assert.equal(weatherFrom(code), null);
  assert.equal(overcast(null), false);
});

test("sound choices survive a reload and work without storage", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = new Map();
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
      },
    });
    assert.equal(savedSwitch("sound"), true);
    saveSwitch("sound", false);
    assert.equal(savedSwitch("sound"), false);
    assert.equal(savedSwitch("effects"), true);
    saveSwitch("sound", true);
    assert.equal(savedSwitch("sound"), true);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("Storage disabled");
      },
    });
    saveSwitch("sound", false);
    assert.equal(savedSwitch("sound"), true);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("a click on the floor finds the spot under the pointer", () => {
  const walker = new Walker(walkSpace);
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const pose = walker.follow(arrangement(w, h));
    for (const [x, z] of [
      [walker.x, walker.z],
      [0, 22],
      [-30, 40],
    ]) {
      const [px, py] = project(pose, [x, floor, z]);
      const [a, b] = groundPoint(pose, px, py, floor);
      assert.ok(Math.hypot(a - x, b - z) < 1e-6);
    }
  }
});

function stroll(walker) {
  const heading = walker.heading;
  let frames = 0;
  while (walker.heading && frames++ < 2400) {
    walker.step(1 / 60);
    assert.ok(walker.clearFloor(walker.x, walker.z));
  }
  assert.ok(frames < 2400);
  assert.ok(Math.hypot(walker.x - heading[0], walker.z - heading[1]) < 1e-6);
}

test("he strolls around the furniture to a clicked spot", () => {
  const walker = new Walker(walkSpace);
  const stops = new Set();
  walker.onStopChange((stop) => stops.add(stop));
  for (const [x, z] of [
    [0, 22],
    [26, 40],
    [-40, 30],
    [-14, 2],
    [0, 22],
  ]) {
    assert.equal(walker.walkTo(x, z), true);
    assert.deepEqual(walker.heading, [x, z]);
    stroll(walker);
  }
  assert.ok(stops.has("window") && stops.has("activity"));
  for (let i = 0; i < 60; i++) walker.step(1 / 60);
  assert.equal(walker.stride, 0);
});

test("clicking furniture or a wall walks up to it", () => {
  for (const [x, z] of [
    [grandAt[0], grandAt[2]],
    [television.at[0], television.at[2]],
    [0, 2],
    [27.8, 9.3],
    [200, 300],
    [-11, -40],
  ]) {
    const walker = new Walker(walkSpace);
    walker.x = 0;
    walker.z = 22;
    assert.equal(walker.clearFloor(x, z), false);
    assert.equal(walker.walkTo(x, z), true);
    stroll(walker);
  }
});

test("steering or going to a station takes over from a stroll", () => {
  const walker = new Walker(walkSpace);
  walker.walkTo(0, 40);
  walker.step(1 / 60);
  walker.move(1, 0);
  assert.equal(walker.heading, undefined);
  walker.move(0, 0);
  walker.walkTo(0, 40);
  walker.approach("piano");
  assert.equal(walker.heading, undefined);
  assert.equal(walker.walkTo(0, 40), false);
  for (let i = 0; walker.approaching && i < 900; i++) walker.step(1 / 60);
  assert.equal(walker.playingPiano, 1);
  assert.equal(walker.walkTo(0, 40), false);
});

test("a sip starts and ends with the mug on the desk", () => {
  for (const value of Object.values(sipPose(0))) assert.equal(value, 0);
  const sip = new Sip();
  const heard = [];
  let peak = 0,
    time = 0;
  sip.start();
  while (sip.active && time < 10) {
    sip.step(1 / 60, false, (cue) => heard.push(cue));
    const { carry, arm, raise, tip } = sip.pose;
    // It only reaches his mouth in his hand, and only tips once it is there.
    if (raise > 0) assert.ok(carry > 0.98 && arm > 0.98);
    if (tip > 0) assert.ok(raise > 0.9);
    peak = Math.max(peak, tip);
    if (time > 1 && time < 1.02) sip.start();
    time += 1 / 60;
  }
  assert.equal(peak, 1);
  assert.ok(time > 3 && time < 4);
  assert.deepEqual(heard, ["mug-up", "sip", "mug-down"]);
  for (const value of Object.values(sip.pose)) assert.equal(value, 0);
});

test("with reduced motion the sip has no flight", () => {
  const sip = new Sip();
  sip.start();
  const seen = new Set();
  const heard = [];
  for (let i = 0; sip.active && i < 200; i++) {
    sip.step(1 / 60, true, (cue) => heard.push(cue));
    seen.add(sip.pose.carry);
  }
  assert.deepEqual([...seen].sort(), [0, 1]);
  assert.deepEqual(heard, ["sip"]);
});

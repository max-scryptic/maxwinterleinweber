// Run with node --test scripts/studio.test.mjs on Node 22.18+.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  Box3,
  BufferGeometry,
  Group,
  Mesh,
  OrthographicCamera,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  FIGURES,
  OPENING,
  roomModel,
  rememberModel,
} from "../src/lib/figure.ts";
import { Attention, gait, musicPose, rigScan } from "../src/components/console/stride.ts";
import { pianoTone } from "../src/components/console/piano-tone.ts";
import {
  effectValue,
  flatMix,
  readBands,
  Spectrum,
} from "../src/components/console/spectrum.ts";
import { Walker, stops, chair } from "../src/components/console/walking.ts";
import { screensaver } from "../src/components/console/display.ts";
import {
  arrangement,
  mixerSize,
  speakerSize,
  speakerYaw,
  target,
} from "../src/components/console/placement.ts";
import {
  back,
  backView,
  floorLamp,
  maxAt,
  markerPoint,
  note,
  pageHeight,
  pageWidth,
  savingsFrame,
  scorePoint,
  grandAt,
  grandYaw,
  metre,
  badgePin,
  badgeWidth,
  badgeAspect,
  profilePosition,
  profileWidth,
  modelAt,
  roomWidth,
  floor,
  calendarFrame,
  hologramPoint,
  projectionPose,
  windowFrame,
  studioWindow,
  television,
  tvGlass,
  transports,
  cdPanel,
  walkSpace,
  tvKeys,
  tvKeyY,
  tvKeyHeight,
  tvTouchTarget,
  project,
  right,
  shot,
} from "../src/components/console/views.ts";

import {
  assemblyProgress,
  START,
  BLOCK,
  TARGET,
} from "../src/lib/piano-goal.ts";

const screens = [
  [320, 568],
  [390, 844],
  [844, 390],
  [768, 1024],
  [900, 780],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
];

test("the mixer clears the speaker and shelf on both desk layouts", () => {
  for (const [w, h] of screens) {
    const { mixer, mixerScale, speaker, shelfX } = arrangement(w, h);
    // Bound the mixer by its diagonal and measure from the speaker's local
    // footprint, including the cones protruding up to one unit from centre.
    const radius = (Math.hypot(mixerSize[0], mixerSize[2]) * mixerScale) / 2;
    const dx = mixer[0] - speaker[0],
      dz = mixer[2] - speaker[2];
    const x = dx * Math.cos(speakerYaw) - dz * Math.sin(speakerYaw);
    const z = dx * Math.sin(speakerYaw) + dz * Math.cos(speakerYaw);
    const distance = Math.hypot(
      Math.max(0, Math.abs(x) - speakerSize[0] / 2),
      Math.max(0, Math.abs(z) - 1),
    );
    assert.ok(distance > radius + 0.08);
    assert.ok(mixer[0] + radius < shelfX - 0.1);
    // Follow the sight line from the far corner of the hardware to
    // the underside of the lowest shelf, which overhangs the desk.
    const pose = shot("mixer", arrangement(w, h));
    const clearance = 2.38 - (mixer[1] + 0.31 * mixerScale);
    const shift = (clearance * Math.sin(pose.azimuth)) / Math.tan(pose.pitch);
    assert.ok(mixer[0] + radius - shift < shelfX - 1.255);
  }
});

test("the grand clears the walls, desk and full sweep of the hologram", async () => {
  const data = await readFile(
    new URL("../public/piano/grand.glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    "",
  );
  const bench = new Box3().setFromObject(scene.getObjectByName("bench"), true);
  assert.ok(Math.abs((bench.min.z + bench.max.z) / 2 - 0.445) < 0.001);
  assert.ok(Math.abs(bench.max.y - 0.5) < 0.01);
  scene.position.set(...grandAt);
  scene.rotation.y = grandYaw;
  scene.scale.setScalar(metre);
  const bounds = new Box3().setFromObject(scene, true);
  assert.ok(Math.abs(bounds.min.y - grandAt[1]) < 0.001);
  assert.ok(bounds.min.z > back && bounds.max.x < right);
  assert.equal(modelAt[1], floor);
  for (const [w, h] of screens) {
    const base = calendarFrame(arrangement(w, h), true);
    // A sphere around the tallest corner covers every spin and grid tilt.
    const radius = Math.hypot(base.width / 2, base.depth / 2, base.tallest);
    assert.ok(modelAt[2] - radius > bounds.max.z + 0.3);
    assert.ok(modelAt[0] + radius < right - 0.3);
    assert.ok(modelAt[0] + (base.baseWidth * base.baseScale) / 2 < right);
    assert.ok(modelAt[2] - 1.45 * base.baseScale > bounds.max.z);
    // Nearest corner projects beyond the 13.9 unit wide piano rug.
    const x = modelAt[0] - (base.baseWidth * base.baseScale) / 2 - grandAt[0],
      z = modelAt[2] - 1.45 * base.baseScale - grandAt[2];
    assert.ok(x * Math.cos(grandYaw) - z * Math.sin(grandYaw) > 13.9 / 2);
    assert.ok(bounds.min.x > arrangement(w, h).shelfX + 0.11);
  }
});

for (const [w, h] of screens) {
  test(`studio controls match the camera at ${w} x ${h}`, () => {
    const l = arrangement(w, h);
    const points = [
      l.monitor,
      l.poster,
      l.drive,
      l.deck,
      l.lamp,
      l.keyboard,
      ...l.discs,
      ...l.places.map((place) => place.at),
    ];
    for (const view of [
      "room",
      "desk",
      "mixer",
      "player",
      "about",
      "badge",
      "torso",
      "head",
      "full",
      "activity",
      "window",
      "videos",
      "piano",
      "score",
      "page-1",
      "page-2",
      "savings",
    ]) {
      const pose = shot(view, l, 40);
      const camera = new OrthographicCamera(
        -w / 2,
        w / 2,
        h / 2,
        -h / 2,
        0.1,
        125,
      );
      camera.rotation.set(-pose.pitch, -pose.azimuth, 0, "YXZ");
      camera.position
        .set(-pose.dx / pose.unit, pose.dy / pose.unit, 58)
        .applyQuaternion(camera.quaternion)
        .add(new Vector3(...pose.focus));
      camera.zoom = pose.unit;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const point of points) {
        const ndc = new Vector3(...point).project(camera);
        const [x, y] = project(pose, point);
        assert.ok(
          Math.abs(x - (ndc.x * w) / 2) < 1e-6 &&
            Math.abs(y + (ndc.y * h) / 2) < 1e-6,
          `${view} at ${point}`,
        );
        if (view !== "desk") continue;
        const { left, top } = target(l, point, 1, 1);
        assert.ok(
          Math.abs(left - w / 2 - x) < 1e-6 && Math.abs(top - h / 2 - y) < 1e-6,
        );
        assert.ok(
          left >= 0 && left <= w && top >= 0 && top <= h,
          `Offscreen control at ${point}`,
        );
      }
    }
  });
}

test("only positive savings assemble the piano, leaving the preview restores it", () => {
  assert.equal(assemblyProgress(START), 0);
  assert.equal(assemblyProgress(-BLOCK), 0);
  assert.equal(assemblyProgress(0), 0);
  assert.equal(assemblyProgress(TARGET / 2), 0.5);
  assert.equal(assemblyProgress(TARGET), 1);
  assert.equal(assemblyProgress(null), 1);
});

test("the piano, stand and lamp stay in view as the camera rotates", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    for (const angle of [-0.25, 0, 0.34, 0.51]) {
      for (const view of ["piano", "savings"]) {
        const pose = shot(view, layout, 0, angle);
        const [lampX, lampY] = project(pose, floorLamp);
        assert.ok(Math.abs(lampX) + 2.23 * pose.unit < w / 2);
        assert.ok(lampY < h / 2 && lampY - 12.1 * pose.unit > -h / 2);
        for (const side of [-1, 1]) {
          const [x, y] = project(
            pose,
            scorePoint(side * pageWidth, (side * pageHeight) / 2),
          );
          assert.ok(Math.abs(x) < w / 2 && Math.abs(y) < h / 2);
        }
      }
    }
  }
});

test("the spread and both individual pages line up with their click targets", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    for (const [view, side] of [
      ["score", 0],
      ["page-1", -1],
      ["page-2", 1],
    ]) {
      const pose = shot(view, layout);
      const width = side ? pageWidth : 2 * pageWidth;
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          const [x, y] = project(
            pose,
            scorePoint(
              (side * pageWidth + dx * width) / 2,
              (dy * pageHeight) / 2,
            ),
          );
          assert.ok(Math.abs(x - (dx * width * pose.unit) / 2) < 1e-5);
          assert.ok(
            Math.abs(y - pose.dy + (dy * pageHeight * pose.unit) / 2) < 1e-5,
          );
          assert.ok(Math.abs(x) < w / 2 && h / 2 + y > 48 && h / 2 - y > 48);
        }
    }
  }
  assert.ok(note.width ** 2 / note.aspect < 0.2 * 2 * pageWidth * pageHeight);
  assert.ok(note.x - note.width / 2 > 0);
});

test("savings marker reaches every balance on the lifted note", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    const frame = savingsFrame(layout);
    const start = markerPoint(layout, 0),
      end = markerPoint(layout, 1);
    const zero = markerPoint(layout, -START / (TARGET - START));
    assert.ok(start[0] > 16 && end[0] < w - 16);
    assert.ok(
      frame.y - frame.height / 2 >= 54 && frame.y + frame.height / 2 < h - 48,
    );
    for (const i of [0, 1]) {
      const fraction = (zero[i] - start[i]) / (end[i] - start[i]);
      assert.ok(Math.abs(START + fraction * (TARGET - START)) < 1e-6);
    }
  }
});

test("the city camera pans along the window, independently of the floor model", () => {
  for (const [w, h] of screens) {
    const l = arrangement(w, h);
    const { travel } = windowFrame(l);
    const { left, end } = studioWindow(l);
    const pose = shot("window", l);
    const [, top] = project(pose, [pose.focus[0], 13, back]);
    const [, bottom] = project(pose, [pose.focus[0], 0.6, back]);
    assert.ok(top + h / 2 > 0 && h / 2 - bottom >= 54);
    for (const dir of [-1, 1]) {
      const edge = shot("window", l, 0, dir * 100);
      assert.equal(edge.focus[0], pose.focus[0] + dir * travel);
      if (travel) {
        assert.ok(edge.focus[0] - w / (2 * edge.unit) > left);
        assert.ok(edge.focus[0] + w / (2 * edge.unit) < end);
      }
    }
  }
});

test("panning the room fully right leaves space beside the model", () => {
  for (const [w, h] of screens) {
    const pose = shot("room", arrangement(w, h));
    const base = calendarFrame(arrangement(w, h));
    const pan = Math.max(0, (pose.unit * roomWidth - w) / 2);
    const [x] = project(pose, [
      modelAt[0] + (base.baseWidth * base.baseScale) / 2,
      floor,
      modelAt[2] + 1.45 * base.baseScale,
    ]);
    assert.ok(x - pan < w / 2 - 6);
  }
});

test("the projector, skyline, calendar and profile link clear the navigation", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    const pose = shot("activity", layout);
    function check(point) {
      const [x, y] = project(pose, point);
      assert.ok(
        Math.abs(x) < w / 2 && h / 2 + y > 48 && h / 2 - y > 52,
        w + " by " + h + " at " + point,
      );
    }
    for (const city of [true, false]) {
      const f = calendarFrame(layout, city);
      for (const sign of [-1, 1]) {
        check([
          modelAt[0] + (sign * f.baseWidth * f.baseScale) / 2,
          floor,
          modelAt[2] + 1.45 * f.baseScale,
        ]);
        check([
          modelAt[0],
          floor + f.header / Math.cos(pose.pitch),
          modelAt[2],
        ]);
        for (let i = 0; i < (city ? 36 : 1); i++) {
          const rotated = {
            ...f,
            ...projectionPose(f.compact, Number(city), (i * Math.PI) / 18),
          };
          if (city) {
            assert.equal(rotated.tilt, 0);
            assert.equal(rotated.top, f.top);
            assert.ok(f.top >= metre * 0.9 && f.top <= metre * 1.05);
          }
          for (const end of [-1, 1]) {
            check(
              hologramPoint(
                rotated,
                (sign * f.width) / 2,
                0,
                (end * f.depth) / 2,
              ),
            );
            check(
              hologramPoint(
                rotated,
                (sign * f.gridWidth) / 2,
                city ? f.tallest : f.rowStep,
                end * (3.5 * f.rowStep + Math.abs(f.bands[0])),
              ),
            );
          }
        }
      }
    }
  }
});

test("only the two complete scans are selectable and saved for the room", () => {
  assert.deepEqual(
    FIGURES.map(({ label, versions }) => [label, versions[0].url]),
    [
      ["Model 1", "/models/scan-02.glb"],
      ["Model 2", "/models/model3.glb"],
    ],
  );
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const storage = new Map();
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key) => storage.get(key),
        setItem: (key, value) => storage.set(key, value),
      },
    });
    assert.equal(roomModel(), OPENING);
    for (const id of ["model3", "scan-02"]) {
      rememberModel(id);
      assert.equal(roomModel(), id);
    }
    storage.set("studio-model", "scan-01");
    assert.equal(roomModel(), OPENING);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("Storage disabled");
      },
    });
    rememberModel("model3");
    assert.equal(roomModel(), OPENING);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("the shirt badge and profile stay clear of the navigation", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    const about = shot("about", layout);
    const [pinX, pinY] = project(about, badgePin);
    const width = badgeWidth * about.unit;
    assert.ok(Math.abs(pinX) + Math.max(width / 2, 29) < w / 2);
    assert.ok(
      h / 2 + pinY + Math.max(22, width / (2 * badgeAspect)) <
        h - (h < 540 ? 48 : 84),
      "badge at " + w + " by " + h,
    );
    const pose = shot("badge", layout);
    const [x, y] = project(pose, profilePosition(layout));
    const half = (profileWidth * pose.unit) / 2;
    assert.ok(Math.abs(x) + half * 1.025 < w / 2);
    assert.ok(h / 2 + y - half * 0.92 > 40);
    assert.ok(h / 2 + y + half / badgeAspect < h - (h < 540 ? 48 : 84));
  }
});

test("the scan framing leaves space for controls above and below Max", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    for (const view of ["full", "torso", "head"]) {
      const pose = shot(view, layout);
      const [x, y, z] = maxAt;
      const head = project(pose, [x, y + 1.8 * metre, z]);
      assert.ok(h / 2 + head[1] >= (h < 540 ? 40 : 64));
      if (view === "full") {
        const feet = project(pose, maxAt);
        assert.ok(h / 2 - feet[1] > (h < 540 ? 105 : w <= 850 ? 175 : 145));
      }
    }
  }
});

test("Back retraces the badge and TV interactions one step at a time", () => {
  for (const view of ["torso", "full", "head"])
    assert.equal(backView(view, false), "badge");
  for (const view of ["page-1", "page-2", "savings"])
    assert.equal(backView(view, false), "score");
  assert.equal(backView("score", false), "piano");
  assert.equal(backView("piano", false), "room");
  assert.equal(backView("badge", false), "about");
  assert.equal(backView("about", false), "room");
  assert.equal(backView("videos", true), "videos");
  assert.equal(backView("videos", false), "room");
});

test("the single CRT aligns one row of controls and the glass with one camera", () => {
  const {
    at: [x, y, z],
    yaw,
  } = television;
  const front = (dx, dy, d) => [
    x + Math.cos(yaw) * dx + Math.sin(yaw) * d,
    y + dy,
    z - Math.sin(yaw) * dx + Math.cos(yaw) * d,
  ];
  assert.deepEqual(
    tvKeys.map((key) => key.id),
    ["previous", "next", "channel", "power"],
  );
  for (const [w, h] of screens) {
    const view = shot("videos", arrangement(w, h));
    for (const side of [-1, 1]) {
      const sx = (side * tvGlass.width) / 2,
        sy = tvGlass.y + (side * tvGlass.height) / 2;
      const [px, py] = project(view, front(sx, sy, 0.181));
      assert.ok(
        Math.abs(px - sx * view.unit) < 1e-6 &&
          Math.abs(py - view.dy + sy * view.unit) < 1e-6,
      );
      assert.ok(Math.abs(px) < w / 2 && Math.abs(py) < h / 2 - 44);
    }
    const glassBottom = view.dy + (tvGlass.height / 2 - tvGlass.y) * view.unit;
    let previousEdge = -w / 2;
    for (const key of tvKeys) {
      const [px, py] = project(view, front(key.x, tvKeyY, 0.182));
      assert.ok(
        Math.abs(px - key.x * view.unit) < 1e-6 &&
          Math.abs(py - view.dy + tvKeyY * view.unit) < 1e-6,
      );
      // Leave a strip of casing below the screen, with larger touch targets
      // that still clear both the player and the neighbouring buttons.
      assert.ok(
        py - (tvKeyHeight * view.unit) / 2 > glassBottom + 0.3 * view.unit,
      );
      const target = tvTouchTarget(key.width, view.unit);
      assert.ok(target.width >= 40 && target.height >= 40);
      assert.ok(px - target.width / 2 > previousEdge);
      previousEdge = px + target.width / 2;
      assert.ok(previousEdge < w / 2);
      assert.ok(py - target.height / 2 > glassBottom);
      assert.ok(py + target.height / 2 < h / 2 - 44);
    }
  }
});

test("the idle Scryptic mark bounces inside the CRT and changes colour at each edge", () => {
  const start = screensaver(0);
  assert.equal(start.x, 128);
  assert.equal(start.y, 72);
  for (const [axis, time, edge] of [
    ["y", 1.95, 114],
    ["x", 2.9, 222],
    ["y", 5.85, 30],
    ["x", 8.7, 34],
  ]) {
    const before = screensaver(time - 0.1);
    const after = screensaver(time + 0.1);
    assert.equal(screensaver(time)[axis], edge);
    assert.equal(before[axis], after[axis]);
    assert.notEqual(before.color, after.color);
  }
});

test("walking reaches every station, slides along furniture and stops on release", () => {
  const seen = new Set();
  for (const [dx, dy] of [
    [0, -1],
    [-1, 0],
    [1, 0],
  ]) {
    const walker = new Walker(walkSpace);
    seen.add(walker.nearby());
    const unsubscribe = walker.onStopChange((stop) => {
      if (stop) seen.add(stop);
    });
    function walk(x, y) {
      walker.move(x, y);
      for (let frame = 0; frame < 465; frame++) {
        walker.step(1 / 60);
        assert.ok(walker.clearFloor(walker.x, walker.z));
      }
    }
    walk(dx, dy);
    if (dx === 1) walk(0, -1);
    const { x, z } = walker;
    walk(0, 0);
    assert.equal(walker.stride, 0);
    assert.deepEqual([walker.x, walker.z], [x, z]);
    unsubscribe();
  }
  assert.deepEqual(seen, new Set(Object.keys(stops)));
});

test("a WASD tap released during loading takes one short step and can be interrupted", () => {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const w = new Walker(walkSpace);
    // Use open floor so none of the four steps slides along furniture.
    w.x = 0;
    w.z = 22;
    const { x, z } = w;
    w.move(dx, dy, true);
    for (let i = 0; i < 60; i++) w.step(i === 0 ? 1 : 1 / 60);
    assert.ok(Math.abs(Math.hypot(w.x - x, w.z - z) - 1.6) < 1e-6);
    assert.equal(w.step(1 / 60), false);
    w.move(dx, dy, true);
    w.move(0, 0);
    assert.equal(w.step(1 / 60), false);
  }
});

test("walking speed is independent of direction and a long frame cannot skip furniture", () => {
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [1, 1],
  ]) {
    const walker = new Walker(walkSpace);
    const { x, z } = walker;
    walker.move(dx, dy);
    walker.step(5);
    assert.ok(Math.abs(Math.hypot(walker.x - x, walker.z - z) - 0.75) < 0.001);
    for (const [px, , pz] of [
      television.at,
      modelAt,
      grandAt,
      floorLamp,
      [0, 0, 2],
      [-0.6, 0, 11.4],
    ]) {
      assert.equal(walker.clearFloor(px, pz), false);
    }
    for (const [width, height] of screens) {
      const pose = walker.follow(arrangement(width, height));
      for (const y of [floor, floor + 1.8 * metre]) {
        const [sx, sy] = project(pose, [walker.x, y, walker.z]);
        assert.ok(Math.abs(sx) < width / 2 && Math.abs(sy) < height / 2 - 60);
      }
    }
  }
});

test("CD controls are separate, reachable and centred on the physical buttons", () => {
  assert.equal(backView("player", false), "desk");
  for (const [width, height] of screens) {
    const layout = arrangement(width, height);
    const pose = shot("player", layout);
    let previous = -width / 2;
    for (const { x } of transports) {
      const [sx, sy] = project(pose, [
        layout.monitor[0] + x,
        cdPanel.y,
        layout.monitor[2] + cdPanel.z,
      ]);
      assert.ok(sx - previous >= 0.41 * pose.unit);
      assert.ok(sx + 0.205 * pose.unit < width / 2);
      assert.ok(Math.abs(sy) < 0.001);
      previous = sx;
    }
  }
});

test("all 13 MIDI keys produce audible mono PCM at the corresponding pitch", async () => {
  for (let i = 0; i < 13; i++) {
    const note = pianoTone(i);
    const wav = new DataView(await note.arrayBuffer());
    assert.equal(note.type, "audio/wav");
    assert.equal(wav.getUint32(0), 0x52494646);
    assert.equal(wav.getUint32(4, true), wav.byteLength - 8);
    assert.equal(wav.getUint16(22, true), 1);
    assert.equal(wav.getUint16(34, true), 16);
    assert.equal(wav.getUint32(40, true), wav.byteLength - 44);
    const rate = wav.getUint32(24, true);
    let crossings = 0,
      energy = 0,
      prev = 0;
    for (let sample = 0; sample < rate; sample++) {
      const value = wav.getInt16(44 + sample * 2, true);
      if (prev <= 0 && value > 0) crossings++;
      energy += (value / 32768) ** 2;
      prev = value;
    }
    assert.ok(Math.sqrt(energy / rate) > 0.1);
    assert.ok(Math.abs(crossings - 440 * 2 ** ((i - 9) / 12)) < 1);
  }
});

test("both scans keep the thumbs with the forearms and swing from the shoulders", () => {
  const up = new Vector3(0, 1, 0);
  for (const {
    versions: [scan],
  } of FIGURES) {
    const sweater = scan.id === "model3";
    for (const sign of [-1, 1]) {
      // Sample the inner thumb, cuff, upper sleeve and adjacent trousers
      // in each scan's rest pose, then rotate into the original mesh axes.
      const thumb = sweater ? (sign > 0 ? 0.12013 : 0.12586) : 0.147;
      const points = [
        new Vector3(sign * thumb, 0.46, 0.05),
        new Vector3(sign * 0.168, 0.49, 0.04),
        new Vector3(sign * 0.134, 0.748, 0),
        new Vector3(sign * 0.11825, 0.418, 0),
      ].map((v) => v.applyAxisAngle(up, -scan.yaw));
      const geometry = new BufferGeometry().setFromPoints([
        ...points,
        new Vector3(-0.25, 0, -0.25),
        new Vector3(0.25, 1, 0.25),
      ]);
      const source = new Mesh(geometry),
        group = new Group();
      group.add(source);
      const rig = rigScan(source, scan);
      const mesh = group.children[0];
      const posed = (i) => mesh.getVertexPosition(i, new Vector3());
      const rest = points[0].distanceTo(points[1]);
      for (let i = 0; i < 44; i++) {
        rig.pose(gait((i * Math.PI) / 22, 1, 0));
        group.updateMatrixWorld(true);
        assert.ok(Math.abs(posed(0).distanceTo(posed(1)) - rest) < 1e-6);
      }
      // Isolate a shoulder turn. A stationary upper sleeve means that
      // the chest is still holding part of the upper arm in place.
      const frame = gait(0, 0, 0);
      for (const leg of frame.legs) leg.shoulder = -0.5;
      rig.pose(frame);
      group.updateMatrixWorld(true);
      assert.ok(posed(2).distanceTo(points[2]) > 0.02);
      assert.ok(posed(3).distanceTo(points[3]) < 1e-6);
      assert.equal(geometry.hasAttribute("skinWeight"), false);
      rig.dispose();
      source.material.dispose();
      geometry.dispose();
    }
  }
});

test("studio nods follow the playhead in half time, even after seeking", () => {
  const rest = { nod: 0, dip: 0, swing: 0 };
  assert.deepEqual(musicPose(10, undefined, true, true), rest);
  for (const bpm of [164, 175]) {
    const beat = 60 / bpm;
    const plain = musicPose(0, bpm, false, true);
    assert.ok(plain.nod > 0 && plain.nod < 0.06);
    assert.equal(plain.dip, 0);
    assert.equal(plain.swing, 0);
    assert.ok(musicPose(beat, bpm, false, true).nod < 0);
    const loud = musicPose(0, bpm, true, true);
    assert.ok(loud.nod > plain.nod && loud.nod < 0.1);
    const moving = musicPose(0, bpm, true, false);
    assert.deepEqual(moving, { ...rest, nod: loud.nod });
    assert.deepEqual(musicPose(320 * beat, bpm, true, true), loud);
    const next = musicPose(2 * beat, bpm, true, true);
    assert.equal(next.swing, -loud.swing);
    assert.equal(next.nod, loud.nod);
  }
});

test("the rave dip bends both knees without lifting or sliding either foot", () => {
  for (let i = 0; i <= 60; i++) {
    const pose = musicPose(i / 30, 175, true, true);
    const frame = gait(0, 0, 0, 0, 0, pose);
    assert.ok(frame.drop >= 0 && frame.drop <= 0.09);
    assert.ok(Math.abs(frame.legs[0].shoulder + frame.legs[1].shoulder) < 1e-8);
    for (const { hip, knee, ankle } of frame.legs) {
      const lower = hip + knee + Math.atan2(0.025, 0.21);
      const shin = Math.hypot(0.21, 0.025) * 12.6;
      const y = frame.drop + 2.961 * Math.cos(hip) + shin * Math.cos(lower);
      const z = 2.961 * Math.sin(hip) + shin * Math.sin(lower);
      assert.ok(Math.abs(y - 0.445 * 12.6) < 1e-6);
      assert.ok(Math.abs(z - 0.025 * 12.6) < 1e-6);
      assert.ok(Math.abs(hip + knee + ankle) < 1e-6);
    }
  }
});

test("the support foot stays planted between heel strike and toe off", () => {
  for (let i = 21; i <= 84; i++) {
    const phase = (i / 120) * Math.PI;
    const frame = gait(phase, 1, 0);
    const leg = frame.legs[1];
    const hip = frame.lean + leg.hip;
    const lower = hip + leg.knee + Math.atan2(0.025, 0.21);
    const ankleY =
      6.3 -
      frame.drop -
      2.961 * Math.cos(hip) -
      Math.hypot(0.21, 0.025) * 12.6 * Math.cos(lower);
    const ankleZ =
      (i / 120) * 4.5 -
      2.961 * Math.sin(hip) -
      Math.hypot(0.21, 0.025) * 12.6 * Math.sin(lower);
    assert.ok(Math.abs(ankleY - 0.693) < 0.01);
    assert.ok(Math.abs(ankleZ - 2.02) < 0.01);
    assert.ok(Math.abs(hip + leg.knee + leg.ankle) < 0.001);
  }
});

test("character walks around furniture, sits, swivels and stands up on departure", () => {
  const w = new Walker(walkSpace);
  function visit(view) {
    w.approach(view);
    for (let frame = 0; w.approaching && frame < 720; frame++) {
      w.step(1 / 60);
      if (!w.sitting) assert.ok(w.clearFloor(w.x, w.z), view);
    }
    assert.equal(w.approaching, false);
    assert.equal(w.nearby(), view);
  }
  visit("window");
  visit("piano");
  assert.equal(w.playingPiano, 1);
  const seat = [w.x, w.z, w.yaw, w.benchOffset];
  for (const view of [
    "score",
    "page-1",
    "page-2",
    "savings",
    "score",
    "piano",
  ]) {
    w.approach(view);
    assert.equal(w.approaching, false);
    assert.deepEqual([w.x, w.z, w.yaw, w.benchOffset], seat);
  }
  visit("activity");
  assert.equal(w.benchOffset, 0);
  assert.equal(w.x, modelAt[0]);
  assert.ok(w.z > modelAt[2] + 4 && Math.cos(w.yaw) < -0.999);
  visit("desk");
  assert.deepEqual([w.x, w.z, w.seated], [chair.x, chair.z, 1]);
  assert.ok(Math.abs(w.chairYaw) < 0.001);
  assert.ok(Math.cos(w.yaw) < -0.999);
  for (const mode of ["player", "mixer"]) {
    w.approach(mode);
    assert.equal(w.seated, 1);
    assert.equal(w.approaching, false);
    assert.equal(backView(mode, false), "desk");
  }
  assert.equal(w.cushionLift, 0);
  visit("videos");
  assert.equal(w.crossLegged, 1);
  assert.equal(w.cushionPressure, 1);
  assert.equal(w.cushionLift, w.cushionHeight);
  assert.ok(w.cushionHeight < 0.5);
  assert.ok(
    Math.abs(
      Math.hypot(w.x - television.at[0], w.z - television.at[2]) - metre,
    ) < 0.001,
  );
  assert.ok(Math.cos(w.yaw - television.yaw) < -0.999);
  assert.equal(w.chairYaw, chair.yaw);
  w.approach("desk");
  w.step(0, true);
  assert.equal(w.seated, 1);
  w.approach("room");
  assert.equal(w.stand(2), false);
  assert.ok(w.clearFloor(w.x, w.z));
});

test("a cancelled approach stops before seating and can be retried", () => {
  const w = new Walker(walkSpace);
  w.approach("desk");
  w.step(1 / 60);
  w.approach("room");
  const point = [w.x, w.z];
  for (let i = 0; i < 30; i++) w.step(1 / 60);
  assert.deepEqual([w.x, w.z], point);
  assert.equal(w.sitting, false);
  w.approach("desk");
  for (let i = 0; i < 240; i++) w.step(1 / 60);
  assert.equal(w.seated, 1);
});

test("captured stride loops smoothly and both feet roll through toe off", () => {
  const first = gait(0, 1, 0),
    last = gait(2 * Math.PI, 1, 0);
  assert.deepEqual(first, last);
  for (const i of [0, 1]) {
    const legs = Array.from(
      { length: 240 },
      (_, k) => gait((k * Math.PI) / 120, 1, 0).legs[i],
    );
    const pitches = legs.map(
      (leg) => leg.hip + leg.knee + leg.ankle + first.lean,
    );
    assert.ok(Math.min(...pitches) < -0.22, "toes lifted at heel strike");
    assert.ok(Math.max(...pitches) > 0.8, "heel lifted during swing");
    let peak = 0;
    for (const [j, leg] of legs.entries()) {
      const next = legs[(j + 1) % legs.length];
      peak = Math.max(peak, leg.knee);
      assert.ok(Math.abs(next.knee - leg.knee) < 0.09);
      assert.ok(Math.abs(next.hip - leg.hip) < 0.09);
    }
    assert.ok(peak > 1);
  }
});

test("bench slides out, stays out through the walk and sit, and resets on cancellation", () => {
  const w = new Walker(walkSpace);
  w.approach("piano");
  let furthest = 0,
    passedEnd = false,
    seated = false;
  for (let i = 0; i < 600 && w.approaching; i++) {
    w.step(1 / 60);
    furthest = Math.max(furthest, w.benchOffset);
    if (w.benchOffset > 3.5) {
      const x = w.x - grandAt[0],
        z = w.z - grandAt[2];
      const side = x * Math.cos(grandYaw) - z * Math.sin(grandYaw);
      const depth = x * Math.sin(grandYaw) + z * Math.cos(grandYaw);
      if (w.seated === 0) {
        assert.ok(side > 4 || depth < 3.5);
        if (side > 4 && depth < 3.5) passedEnd = true;
      }
      if (w.seated === 1) seated = true;
    }
    if (w.benchOffset < furthest) assert.ok(passedEnd && seated);
  }
  assert.ok(seated && w.benchOffset < furthest);
  assert.ok(
    Math.abs(
      Math.hypot(w.x - grandAt[0], w.z - grandAt[2]) -
        0.445 * metre -
        w.benchOffset,
    ) < 0.001,
  );
  assert.ok(Math.cos(w.yaw - grandYaw) < -0.999);
  w.approach("room");
  for (let tick = 0; tick < 240 && w.sitting; tick++) w.stand(1 / 60);
  assert.equal(w.sitting, false);
  assert.ok(w.clearFloor(w.x, w.z));
  assert.equal(w.benchOffset, 0);
  w.approach("piano");
  for (let i = 0; i < 64; i++) w.step(1 / 60);
  assert.ok(w.benchOffset > 3);
  w.approach("videos");
  w.step(0, true);
  assert.equal(w.benchOffset, 0);
  assert.equal(w.crossLegged, 1);
});

test("the head leads the first step and glances yield to movement and reduced motion", () => {
  const attention = new Attention();
  let min = 0,
    max = 0,
    breath = 0,
    shift = 0;
  for (let i = 0; i < 17 * 12; i++) {
    attention.update(1 / 12, true);
    min = Math.min(min, attention.yaw);
    max = Math.max(max, attention.yaw);
    shift = Math.max(shift, Math.abs(attention.shift));
    breath = Math.max(breath, Math.abs(attention.breath));
  }
  assert.ok(min < -0.28 && max > 0.36);
  assert.ok(shift > 0.1 && shift < 0.17 && breath > 0.02 && breath < 0.05);
  for (const [view, sign] of [
    ["piano", 1],
    ["videos", -1],
  ]) {
    const w = new Walker(walkSpace);
    const start = [w.x, w.z, w.yaw];
    w.approach(view);
    for (let i = 0; i < 12; i++) {
      w.step(1 / 60);
      attention.update(1 / 60, false, w.glance());
    }
    assert.deepEqual([w.x, w.z, w.yaw], start);
    assert.ok(attention.yaw * sign > 0.53 && Math.abs(attention.yaw) < 0.84);
    w.approach("room");
    assert.equal(w.glance(), undefined);
    w.approach(view);
    w.step(0, true);
    assert.equal(w.approaching, false);
    attention.update(0.1, false, w.glance(), true);
    assert.deepEqual(attention, new Attention());
  }
});

test("each rig turns the face independently and keeps idle soles planted", () => {
  for (const {
    versions: [scan],
  } of FIGURES) {
    const up = new Vector3(0, 1, 0);
    const points = [
      new Vector3(0, 0.93, 0.058),
      new Vector3(0.108, 0.81, 0),
      new Vector3(0.06, 0.01, 0),
      new Vector3(-0.06, 0.01, 0),
    ].map((p) => p.applyAxisAngle(up, -scan.yaw));
    const geometry = new BufferGeometry().setFromPoints([
      ...points,
      new Vector3(-0.2, 0, -0.2),
      new Vector3(0.2, 1, 0.2),
    ]);
    const source = new Mesh(geometry),
      group = new Group();
    group.add(source);
    const rig = rigScan(source, scan);
    const a = new Attention();
    a.yaw = 0.7;
    a.shift = 0.15;
    a.breath = 0.037;
    rig.pose(gait(0, 0, 0), a);
    group.updateMatrixWorld(true);
    const vertex = (i) =>
      group.children[0]
        .getVertexPosition(i, new Vector3())
        .applyAxisAngle(up, scan.yaw);
    assert.ok(vertex(0).x > 0.03);
    assert.ok(Math.abs(vertex(1).x - 0.108) < 1e-5);
    for (const i of [2, 3]) {
      const world = vertex(i).add(
        new Vector3(a.shift, a.breath, 0).divideScalar(12.6),
      );
      assert.ok(
        world.distanceTo(points[i].applyAxisAngle(up, scan.yaw)) < 1e-5,
      );
    }
    rig.dispose();
    source.material.dispose();
    geometry.dispose();
  }
});

test("floor sit transfers weight between planted feet and reverses without a jump", () => {
  let previous;
  const up = new Vector3(1, 0, 0);
  for (let i = 1; i <= 120; i++) {
    const t = i / 120,
      f = gait(0, 0, t, t);
    const feet = f.legs.map(({ floor }, index) => {
      const side = index ? 1 : -1;
      const point = new Vector3(0, -0.21, -0.025)
        .applyAxisAngle(up, floor.knee)
        .add(new Vector3(0, -0.235, 0))
        .applyQuaternion(floor.hip)
        .add(new Vector3(side * 0.053, 0, -0.02))
        .multiplyScalar(12.6)
        .applyAxisAngle(up, f.lean)
        .add(new Vector3(f.sway, 6.3 - f.drop, -f.back));
      if (i <= 40) assert.ok(Math.abs(point.z + 0.045 * 12.6) < 0.001);
      return point;
    });
    assert.ok(Math.abs(Math.min(...feet.map((p) => p.y)) - 0.693) < 0.1);
    if (previous)
      feet.forEach((v, k) => assert.ok(v.distanceTo(previous[k]) < 0.22));
    previous = feet;
  }
  assert.ok(
    previous[0].x > previous[1].x &&
      Math.abs(previous[0].z - previous[1].z) > 0.75,
  );
  const w = new Walker(walkSpace);
  w.approach("videos");
  for (let n = 0; n < 500 && w.crossLegged < 0.55; n++) w.step(1 / 60);
  const partial = w.crossLegged;
  assert.ok(partial >= 0.55 && partial < 0.57);
  w.approach("desk");
  w.step(1 / 60);
  assert.equal(w.crossLegged, partial);
  for (let i = 0; i < 150; i++) w.step(1 / 60);
  assert.equal(w.crossLegged, 0);
});

test("walkable gaps beside the piano, lamp and TV connect to every station", () => {
  for (const layout of [arrangement(390, 844), arrangement(1280, 840)]) {
    for (const [x, z] of [
      [5.2, 12],
      [6, 16],
      [12, 18],
      [21, 18],
      [25, 15],
      [27, 16],
      [-17, 1],
    ]) {
      for (const target of ["desk", "piano", "activity", "window", "videos"]) {
        const walker = new Walker(walkSpace, layout);
        assert.ok(walker.clearFloor(x, z));
        walker.x = x;
        walker.z = z;
        walker.approach(target);
        assert.ok(walker.approaching);
        for (let i = 0; i < 600 && walker.approaching; i++) {
          walker.step(1 / 40);
          if (!walker.sitting) assert.ok(walker.clearFloor(walker.x, walker.z));
        }
        assert.ok(!walker.approaching);
        assert.equal(walker.nearby(), target);
      }
    }
  }
});

test("the mixer separates bass and treble, decays in silence and resets on pause", () => {
  const levels = new Float32Array(6),
    bins = new Float32Array(1024).fill(-Infinity);
  bins[3] = -20;
  readBands(bins, 24, levels, 0.1);
  assert.ok(levels[0] > 0.8 && levels.slice(1).every((x) => x === 0));
  bins[3] = -Infinity;
  bins[260] = -30;
  readBands(bins, 24, levels, 0.1);
  assert.ok(levels[0] < 0.5 && levels[5] > 0.75);
  bins.fill(-Infinity);
  readBands(bins, 24, levels, 1);
  assert.ok(levels.every((x) => x < 0.001));
  let creates = 0;
  const filters = [],
    delays = [];
  function param() {
    return {
      value: 0,
      setTargetAtTime(v) {
        this.value = v;
      },
    };
  }
  function connect(next) {
    return next;
  }
  const context = {
    createBiquadFilter() {
      const filter = {
        frequency: param(),
        gain: param(),
        Q: param(),
        connect,
        disconnect() {},
      };
      filters.push(filter);
      return filter;
    },
    createGain: () => ({ gain: param(), connect, disconnect() {} }),
    createDelay() {
      const delay = {
        delayTime: param(),
        connect,
        disconnect() {
          this.disconnected = true;
        },
      };
      delays.push(delay);
      return delay;
    },

    state: "running",
    sampleRate: 48000,
    createMediaElementSource() {
      creates++;
      return { connect() {} };
    },
    createAnalyser() {
      return {
        context,
        getFloatFrequencyData(buffer) {
          buffer.fill(-Infinity);
          buffer[3] = -25;
        },
      };
    },
  };
  const meter = new Spectrum();
  const player = {};
  meter.connect(context, player);
  meter.connect(context, player);
  assert.equal(creates, 1);
  assert.deepEqual(
    filters.map((f) => f.type),
    ["lowpass", "highpass", "lowshelf"],
  );
  assert.deepEqual(
    filters.map((f) => f.frequency.value),
    [24000, 0, 135],
  );
  meter.setMix({ low: 64, high: 42, bass: 50, echo: 60 });
  assert.equal(filters[0].frequency.value, effectValue("low", 64));
  assert.equal(filters[1].frequency.value, effectValue("high", 42));
  assert.equal(filters[2].gain.value, 4.5);
  meter.clearEcho();
  assert.equal(delays[0].disconnected, true);
  assert.equal(delays[1].delayTime.value, 0.265);
  meter.setMix(flatMix);
  assert.deepEqual(
    filters.map((f) => f.frequency.value),
    [24000, 0, 135],
  );
  assert.ok(meter.sample(0.1, true)[0] > 0.6);
  assert.ok(meter.sample(0.1, false).every((x) => x === 0));
});

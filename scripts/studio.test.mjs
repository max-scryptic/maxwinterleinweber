// Run with node --test scripts/studio.test.mjs on Node 22.18+.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, OrthographicCamera, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { arrangement, target } from "../src/components/console/placement.ts";
import {
  back,
  grandAt,
  grandYaw,
  metre,
  notePose,
  noteTilt,
  paperWidth,
  studioWindow,
  television,
  tvGlass,
  tvKeys,
  tvKeyY,
  project,
  right,
  shot,
} from "../src/components/console/views.ts";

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

test("the grand stands on the rug and clears the walls and desk", async () => {
  const data = await readFile(
    new URL("../public/piano/grand.glb", import.meta.url),
  );
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    "",
  );
  scene.position.set(...grandAt);
  scene.rotation.y = grandYaw;
  scene.scale.setScalar(metre);
  const bounds = new Box3().setFromObject(scene, true);
  assert.ok(Math.abs(bounds.min.y - grandAt[1]) < 0.001);
  assert.ok(bounds.min.z > back && bounds.max.x < right);
  for (const [w, h] of screens)
    assert.ok(bounds.min.x > arrangement(w, h).shelfX + 0.11);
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
      "about",
      "activity",
      "videos",
      "piano",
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

test("the GitHub shot clears the window frame before the room disappears", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    const { left, paneWidth } = studioWindow(layout);
    const {
      unit,
      focus: [x, y],
    } = shot("activity", layout);
    assert.ok(x - w / (2 * unit) > left + paneWidth + 0.13);
    assert.ok(x + w / (2 * unit) < left + 2 * paneWidth - 0.13);
    assert.ok(y + h / (2 * unit) < 10.6 - 0.08);
    assert.ok(y - h / (2 * unit) > television.at[1] + 3.94);
  }
});

test("the whole About note fits above the dock", () => {
  for (const [w, h] of screens) {
    const layout = arrangement(w, h);
    const pose = shot("about", layout);
    const [x, y] = project(pose, notePose(layout, true));
    const half = (paperWidth * pose.unit) / 2;
    const top =
      h / 2 + y - half * (1.2 * Math.cos(noteTilt) + Math.sin(noteTilt));
    const bottom = h + 2 * y - top;
    assert.ok(
      Math.abs(x) + half * (Math.cos(noteTilt) + 1.2 * Math.sin(noteTilt)) <
        w / 2,
    );
    assert.ok(top > 40 && bottom < h - (h < 540 ? 48 : 84), w + " by " + h);
  }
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
    for (const key of tvKeys) {
      const [px, py] = project(view, front(key.x, tvKeyY, 0.182));
      assert.ok(
        Math.abs(px - key.x * view.unit) < 1e-6 &&
          Math.abs(py - view.dy + tvKeyY * view.unit) < 1e-6,
      );
      assert.ok(Math.abs(px) + (key.width * view.unit) / 2 < w / 2);
      assert.ok(py + 0.42 * view.unit < h / 2 - 44);
    }
  }
});

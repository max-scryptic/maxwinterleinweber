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

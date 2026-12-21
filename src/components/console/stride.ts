import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import type { Version } from "@/lib/figure";
import { cycle } from "./walk-cycle.mjs";

const height = 12.6;
const thigh = 0.235 * height;
const shin = Math.hypot(0.21, 0.025) * height;
const neutral = Math.atan2(0.025, 0.21);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = MathUtils.lerp;

// Sample by distance, so input, frame rate and the automatic routes all
// share the same stride. The second leg is half a recording out of phase.
function sample(t: number) {
  const p = (t * cycle.length) / 2;
  const index = Math.floor(p);
  const next = cycle[(index + 1) % cycle.length];
  return cycle[index % cycle.length].map((a, i) => mix(a, next[i], p - index));
}

export function gait(
  phase: number,
  stride: number,
  seated: number,
  cross = 0,
  piano = 0,
) {
  const t = (phase / Math.PI) % 2;
  const left = sample(t),
    right = sample((t + 1) % 2);
  const fold = Math.sin(seated * Math.PI);
  const lean = 0.04 * stride + 0.1 * seated + 0.105 * piano + 0.29 * fold;
  const sway = (left[4] - right[4]) * 0.043 * stride;
  const rise = (left[3] + right[3]) * 0.034;
  const twist = ((left[5] - right[5]) * 0.35 - (left[6] - right[6])) * stride;
  const drop = (0.36 - rise) * stride + 2.12 * seated + 3.2 * cross;
  function leg(side: number, data: number[], time: number) {
    const [travel, lift, pitch, , , , , arm, elbow] = data;
    // Keep the support foot fixed in world space during flat contact. Blend
    // back to the capture for heel strike, toe off and the passing foot.
    const contact =
      MathUtils.smoothstep(time, 0, 0.17) *
      (1 - MathUtils.smoothstep(time, 0.7, 1.14));
    const toe = stride * pitch * 0.78 * (1 - contact);
    const z =
      mix(
        -0.025 * height,
        mix(0.22 + travel * 0.073, 2.02 - 4.5 * time, contact),
        stride,
      ) +
      3.62 * seated;
    const clearance = Math.max(
      0,
      lift * 0.075 * stride * (1 - contact),
      1.39 * Math.sin(toe),
      -0.45 * Math.sin(toe),
    );
    const y = 0.445 * height - drop - clearance;
    const length = Math.hypot(z, y);
    const hip =
      Math.atan2(-z, y) -
      Math.acos(
        clamp(
          (length * length + thigh * thigh - shin * shin) /
            (2 * length * thigh),
        ),
      );
    const knee =
      Math.acos(
        MathUtils.clamp(
          (length * length - thigh * thigh - shin * shin) / (2 * thigh * shin),
          -1,
          1,
        ),
      ) - neutral;
    // Open the thighs, then fold the shins inwards at different depths so
    // the ankles can cross. The arms settle toward the lap or the piano keys.
    return {
      hip: mix(hip, -1.59 + 0.02 * side, cross) - lean,
      knee: mix(knee, 2.31 + side * 0.14, cross),
      ankle: mix(toe - hip - knee, 0.18, cross),
      open: side * 0.71 * cross,
      roll: side * 1.65 * cross,
      shoulder:
        (arm * 0.91 + 0.04) * stride -
        0.18 * seated -
        0.31 * fold -
        0.74 * piano +
        0.29 * cross,
      elbow:
        (elbow + 0.31) * 0.52 * stride -
        1.05 * seated +
        0.44 * piano -
        0.27 * cross,
    };
  }
  return {
    lean,
    drop,
    sway,
    twist,
    motion: stride + seated,
    legs: [leg(-1, right, (t + 1) % 2), leg(1, left, t)],
  };
}

// Measured in the front-facing scan, as fractions of standing height.
// Each pair is ordered by local X (negative, positive). The arms aren't
// mirror images: the checked shirt has one elbow further forward.
const fittings = {
  "scan-02": [
    {
      shoulder: [-0.115, 0.799, -0.046],
      elbow: [-0.145, 0.622, -0.052],
      bend: 0.215,
    },
    { shoulder: [0.112, 0.8, 0.001], elbow: [0.151, 0.625, 0.027], bend: 0.46 },
  ],
  model3: [
    {
      shoulder: [-0.112, 0.794, -0.022],
      elbow: [-0.141, 0.619, -0.016],
      bend: 0.22,
    },
    {
      shoulder: [0.109, 0.798, -0.017],
      elbow: [0.145, 0.618, 0.009],
      bend: 0.34,
    },
  ],
} as const;

// The photogrammetry joined the sleeves to the shirt in narrow strips.
// Detach the crossing triangles on the animated clone only. Fill each
// exposed rim with the same skin weights as the fabric around it.
function separateSleeves(
  mesh: SkinnedMesh,
  sides: Int8Array,
  heights: Float32Array,
) {
  const geometry = mesh.geometry,
    faces = geometry.index?.array;
  if (!faces) return;
  // The index belongs to the clone. Compact it in place instead of
  // allocating another full copy for a few hundred seam triangles.
  let retained = 0;
  const patches = new Map<number, number[]>();
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2];
    if (
      sides[a] * sides[b] >= 0 &&
      sides[b] * sides[c] >= 0 &&
      sides[c] * sides[a] >= 0
    ) {
      faces[retained++] = a;
      faces[retained++] = b;
      faces[retained++] = c;
      continue;
    }
    const key = Math.abs(sides[a] || sides[b]);
    if (!patches.has(key)) patches.set(key, []);
    patches.get(key)!.push(a, b, c);
  }
  if (!patches.size) return;
  geometry.setIndex(new BufferAttribute(faces.subarray(0, retained), 1));
  const position = geometry.getAttribute("position");
  const vertex = new Vector3();
  const apex = new Vector3();
  const points: number[] = [],
    texels: number[] = [];
  for (const patch of patches.values()) {
    const top = patch.reduce((a, b) => (heights[a] > heights[b] ? a : b));
    for (const sign of [-1, 1]) {
      const rim = patch.filter((i) => sides[i] * sign > 0);
      if (!rim.length) continue;
      // The top of an underarm slit stays shared. The small closed joins
      // at either cuff have two independent rims.
      const base = rim.reduce((a, b) => (heights[a] < heights[b] ? a : b));
      const tip = sides[top] === 0 ? top : base;
      // UV islands can duplicate the same physical vertex.
      apex.fromBufferAttribute(position, tip);
      for (let i = 0; i < patch.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          const a = patch[i + j],
            b = patch[i + ((j + 1) % 3)];
          if (
            sides[a] * sign >= 0 &&
            sides[b] * sign >= 0 &&
            !vertex.fromBufferAttribute(position, a).equals(apex) &&
            !vertex.fromBufferAttribute(position, b).equals(apex)
          ) {
            points.push(a, b, tip);
            // Adjacent faces in the scan can be far apart on its atlas.
            // Sample local fabric instead of interpolating across islands.
            texels.push(base, base, base);
          }
        }
      }
    }
  }
  const lining = new BufferGeometry();
  for (const name of ["position", "normal", "uv", "skinIndex", "skinWeight"]) {
    const attribute = geometry.getAttribute(name);
    if (!attribute) continue;
    const data = [];
    for (const i of name === "uv" ? texels : points) {
      for (let j = 0; j < attribute.itemSize; j++)
        data.push(attribute.getComponent(i, j));
    }
    lining.setAttribute(
      name,
      new Float32BufferAttribute(data, attribute.itemSize),
    );
  }
  const panel = new SkinnedMesh(lining, mesh.material);
  panel.bind(mesh.skeleton);
  mesh.add(panel);
  return lining;
}

// Both captures are single meshes in a standing pose. Build a small skeleton
// in mesh coordinates so the cached GLTF and the profile viewer stay untouched.
export function rigScan(source: Mesh, scan: Version) {
  const { id, yaw } = scan;
  const fit = fittings[id];
  const geometry = source.geometry.clone();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const height = box.max.y - box.min.y;
  const centre = box.getCenter(new Vector3());
  const up = new Vector3(0, 1, 0);
  const axis = new Vector3(1, 0, 0).applyAxisAngle(up, -yaw);
  const root = new Bone();
  const bones = [root];
  function joint(parent: Bone, y: number, z: number, x = 0) {
    const bone = new Bone();
    bone.position
      .set(x * height, y * height, z * height)
      .applyAxisAngle(up, -yaw);
    if (parent === root) bone.position.add(centre);
    parent.add(bone);
    bones.push(bone);
    return bone;
  }
  const legs = Array.from({ length: 2 }, (_, i) => {
    const hip = joint(root, 0, -0.02);
    hip.position.addScaledVector(axis, (i ? 1 : -1) * 0.053 * height);
    const knee = joint(hip, -0.235, 0);
    const ankle = joint(knee, -0.21, -0.025);
    const {
      shoulder: [x, y, z],
      elbow: [ex, ey, ez],
    } = fit[i];
    const arm = joint(root, y - 0.5, z, x);
    const elbow = joint(arm, ey - y, ez - z, ex - x);
    return { hip, knee, ankle, arm, elbow };
  });
  const position = geometry.getAttribute("position");
  const indices = new Uint16BufferAttribute(
    new Uint16Array(position.count * 4),
    4,
  );
  const weights = new Float32BufferAttribute(
    new Float32Array(position.count * 4),
    4,
  );
  const point = new Vector3();
  const depth = new Vector3(0, 0, 1).applyAxisAngle(up, -yaw);
  const sides = new Int8Array(position.count);
  const heights = new Float32Array(position.count);
  const smooth = MathUtils.smoothstep;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).sub(centre).divideScalar(height);
    const x = point.dot(axis),
      y = point.y + 0.5;
    const hip = x < 0 ? 1 : 6;
    // The sweater thumb and trousers come within 0.002 of each other.
    // Put the boundary in the gap and start blending only above the cuffs.
    const sleeve = fit[x < 0 ? 0 : 1];
    const cuff = id === "model3" ? 0.119 : 0.131;
    const upper = smooth(y, 0.5, 0.7);
    const z = point.dot(depth);
    const armpit = id === "scan-02" ? 0.095 : x < 0 ? 0.093 : 0.094;
    let seam = mix(cuff, armpit, upper);
    // The forward elbow clears the back of the shirt. On the sweater
    // the opposite cuff touches a small fold just below the elbow.
    if (id === "scan-02" && x > 0) seam += clamp(-z / 0.03) * 0.01;
    if (id === "model3" && x < 0)
      seam += 0.006 * Math.exp(-(((y - 0.591) / 0.015) ** 2));
    heights[i] = y;
    if (y > 0.51 && y < 0.678) {
      const cuffJoin = id === "model3" && y < (x < 0 ? 0.614 : 0.645);
      const patch = (x < 0 ? 1 : 3) + Number(cuffJoin);
      sides[i] = Math.abs(x) > seam ? patch : -patch;
    }
    const inner = mix(
      Number(Math.abs(x) > seam),
      smooth(Math.abs(x), seam - 0.034, seam + 0.034),
      smooth(y, 0.63, 0.697),
    );
    const shoulder = sleeve.shoulder[1];
    const arm =
      inner *
      smooth(y, 0.38, 0.404) *
      (1 - smooth(y, shoulder - 0.034, shoulder + 0.054));
    if (y > 0.32) {
      const leg = (1 - arm) * (1 - smooth(y, 0.365, 0.51));
      const right = smooth(x, -0.03, 0.03);
      const elbow =
        1 - smooth(y, sleeve.elbow[1] - 0.034, sleeve.elbow[1] + 0.034);
      // Share the seam between thighs so seated trousers stay continuous.
      if (arm > 0) {
        indices.setXYZW(i, 0, hip, hip + 3, hip + 4);
        weights.setXYZW(i, 1 - arm - leg, leg, arm * (1 - elbow), arm * elbow);
      } else {
        indices.setXYZW(i, 0, 1, 6, 0);
        weights.setXYZW(i, 1 - leg, leg * (1 - right), leg * right, 0);
      }
    } else {
      const foot = y < 0.13;
      const from = foot ? hip + 1 : hip;
      const blend = foot ? smooth(y, 0.035, 0.085) : smooth(y, 0.22, 0.31);
      indices.setXYZW(i, from, from + 1, 0, 0);
      weights.setXYZW(i, blend, 1 - blend, 0, 0);
    }
  }
  geometry.setAttribute("skinIndex", indices);
  geometry.setAttribute("skinWeight", weights);
  const mesh = new SkinnedMesh(geometry, source.material);
  mesh.add(root);
  mesh.bind(new Skeleton(bones));
  const lining = separateSleeves(mesh, sides, heights);
  mesh.position.copy(source.position);
  mesh.scale.copy(source.scale);
  mesh.castShadow = true;
  source.parent!.add(mesh);
  source.removeFromParent();
  const rotation = new Quaternion();
  return {
    pose(frame: ReturnType<typeof gait>) {
      legs.forEach(({ hip, knee, ankle, arm, elbow }, i) => {
        const angles = frame.legs[i];
        hip.quaternion
          .setFromAxisAngle(up, angles.open - frame.twist)
          .multiply(rotation.setFromAxisAngle(axis, angles.hip))
          .multiply(rotation.setFromAxisAngle(up, angles.roll));
        knee.quaternion.setFromAxisAngle(axis, angles.knee);
        ankle.quaternion.setFromAxisAngle(axis, angles.ankle);
        arm.quaternion.setFromAxisAngle(axis, angles.shoulder);
        elbow.quaternion.setFromAxisAngle(
          axis,
          angles.elbow + frame.motion * fit[i].bend,
        );
      });
    },
    dispose() {
      lining?.dispose();
      mesh.skeleton.dispose();
      geometry.dispose();
    },
  };
}

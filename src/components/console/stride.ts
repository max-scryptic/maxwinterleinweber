import {
  Bone,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";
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

// Both captures are single meshes in a standing pose. Build a small skeleton
// in mesh coordinates so the cached GLTF and the profile viewer stay untouched.
export function rigScan(source: Mesh, yaw: number) {
  const geometry = source.geometry.clone();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const height = box.max.y - box.min.y;
  const centre = box.getCenter(new Vector3());
  const up = new Vector3(0, 1, 0);
  const axis = new Vector3(1, 0, 0).applyAxisAngle(up, -yaw);
  const root = new Bone();
  const bones = [root];
  function joint(parent: Bone, y: number, z: number) {
    const bone = new Bone();
    bone.position.set(0, y * height, z * height).applyAxisAngle(up, -yaw);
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
    const arm = joint(root, 0.295, -0.02);
    arm.position.addScaledVector(axis, (i ? 1 : -1) * 0.132 * height);
    const elbow = joint(arm, -0.174, 0);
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
  const smooth = MathUtils.smoothstep;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).sub(centre).divideScalar(height);
    const x = point.dot(axis),
      y = point.y + 0.5;
    const hip = x < 0 ? 1 : 6;
    // Feather the shoulders where the sleeves touch the shirt. The hands
    // hang below the hips, so exclude them from the leg weights as well.
    const arm =
      smooth(Math.abs(x), 0.113, 0.151) *
      smooth(y, 0.365, 0.41) *
      (1 - smooth(y, 0.68, 0.8));
    if (y > 0.32) {
      const leg = (1 - arm) * (1 - smooth(y, 0.365, 0.51));
      const right = smooth(x, -0.03, 0.03);
      const elbow = 1 - smooth(y, 0.585, 0.655);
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
  mesh.position.copy(source.position);
  mesh.scale.copy(source.scale);
  mesh.castShadow = true;
  source.parent!.add(mesh);
  source.removeFromParent();
  // The scans have different resting wrist positions. Account for the bend
  // already captured in the sleeves before adding motion from the clip.
  const forearm = yaw === Math.PI ? [0.06, 0.55] : [0.22, 0.4];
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
          angles.elbow + frame.motion * forearm[i],
        );
      });
    },
    dispose() {
      mesh.skeleton.dispose();
      geometry.dispose();
    },
  };
}

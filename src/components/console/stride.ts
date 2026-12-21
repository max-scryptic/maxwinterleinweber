import {
  Bone,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from "three";
// The planted ankle travels backwards at the walking speed. The free foot
// passes it on a lifted arc with matching velocity at heel strike and toe off.
const stepLength = 4.5;
const height = 12.6;
const thigh = 0.235 * height;
const shin = Math.hypot(0.21, 0.025) * height;
const neutral = Math.atan2(0.025, 0.21);
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function gait(phase: number, stride: number, seated: number) {
  const swing = Math.sin(phase) * stride;
  const weight = Math.cos(phase) * stride;
  const fold = Math.sin(seated * Math.PI);
  const lean = 0.032 * stride + 0.1 * seated + 0.29 * fold;
  const drop = 0.06 * stride + 0.54 * weight * weight + 2.12 * seated;
  const sway = 0.18 * swing;
  function leg(side: number) {
    const t = (phase / Math.PI + (side < 0 ? 1 : 0)) % 2;
    const u = clamp(t - 1),
      lift = Math.sin(u * Math.PI);
    const travel = stepLength * (0.5 - t + 2 * u * u * (3 - 2 * u));
    const z = -0.025 * height + stride * travel + 3.62 * seated;
    const y = 0.445 * height - drop - stride * lift * lift * (0.84 - 0.28 * u);
    const length = Math.hypot(z, y);
    // Cosine rule for the two segments. The scans have a slight natural
    // bend at rest, which must be subtracted from the joint rotations.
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
        Math.min(
          1,
          Math.max(
            -1,
            (length * length - thigh * thigh - shin * shin) /
              (2 * thigh * shin),
          ),
        ),
      ) - neutral;
    const toe = stride * lift * (0.64 - 0.96 * u);
    const arm = side * 0.25 * Math.cos(phase) * stride;
    return {
      hip: hip - lean,
      knee,
      ankle: toe - hip - knee,
      shoulder: arm + 0.09 * stride - 0.18 * seated - 0.31 * fold,
      elbow: -0.21 * stride - Math.max(0, -arm) * 0.55 - 1.05 * seated,
    };
  }
  return { lean, drop, sway, legs: [leg(-1), leg(1)] };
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
  const legs = Array.from({ length: 2 }, () => {
    const hip = joint(root, 0, -0.02);
    const knee = joint(hip, -0.235, 0);
    const ankle = joint(knee, -0.21, -0.025);
    const arm = joint(root, 0.295, -0.02);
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
  return {
    pose(frame: ReturnType<typeof gait>) {
      legs.forEach(({ hip, knee, ankle, arm, elbow }, i) => {
        const angles = frame.legs[i];
        hip.quaternion.setFromAxisAngle(axis, angles.hip);
        knee.quaternion.setFromAxisAngle(axis, angles.knee);
        ankle.quaternion.setFromAxisAngle(axis, angles.ankle);
        arm.quaternion.setFromAxisAngle(axis, angles.shoulder);
        elbow.quaternion.setFromAxisAngle(axis, angles.elbow);
      });
    },
    dispose() {
      mesh.skeleton.dispose();
      geometry.dispose();
    },
  };
}

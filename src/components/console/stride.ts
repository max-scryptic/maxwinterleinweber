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
import type { Walker } from "./walking";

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
    return { hip, knee, ankle, arm };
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
    const hip = x < 0 ? 1 : 5;
    // Feather the shoulders where the sleeves touch the shirt. The hands
    // hang below the hips, so exclude them from the leg weights as well.
    const arm =
      smooth(Math.abs(x), 0.113, 0.151) *
      smooth(y, 0.365, 0.41) *
      (1 - smooth(y, 0.68, 0.8));
    const leg =
      (1 - arm) * (1 - smooth(y, 0.39, 0.515)) * smooth(Math.abs(x), 0, 0.03);
    const shin = 1 - smooth(y, 0.22, 0.31);
    const foot = 1 - smooth(y, 0.035, 0.085);
    // A vertex crosses either the knee or the ankle, never both.
    const from = foot > 0 ? hip + 1 : hip;
    const blend = foot > 0 ? foot : shin;
    indices.setXYZW(i, 0, hip + 3, from, from + 1);
    weights.setXYZW(i, 1 - arm - leg, arm, leg * (1 - blend), leg * blend);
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
    pose({ stride, phase }: Walker) {
      legs.forEach(({ hip, knee, ankle, arm }, i) => {
        const t = phase + i * Math.PI;
        const swing = Math.sin(t) * stride;
        const bend = Math.max(0, Math.cos(t)) ** 2 * stride;
        const thigh = -0.36 * swing - 0.34 * bend;
        hip.quaternion.setFromAxisAngle(axis, thigh);
        knee.quaternion.setFromAxisAngle(axis, 0.72 * bend);
        ankle.quaternion.setFromAxisAngle(axis, -thigh - 0.5 * bend);
        arm.quaternion.setFromAxisAngle(axis, 0.22 * swing);
      });
    },
    dispose() {
      mesh.skeleton.dispose();
      geometry.dispose();
    },
  };
}

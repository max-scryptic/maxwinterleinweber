import * as THREE from "three";

// Match the assemblies exported by scripts/grand-piano.py. Build upwards
// from the wheels, then run across the strings and keys from bass to treble.
const stages = [
  ["frame", 0, 0.22, "y"],
  ["strings", 0.22, 0.36, "x"],
  ["action", 0.36, 0.43, "x"],
  ["keyboard", 0.43, 0.58, "x"],
  ["case", 0.58, 0.73, "y"],
  ["finish", 0.73, 0.83, "y"],
  ["lid", 0.83, 1, "x"],
  ["prop", 0.9, 1, "y"],
] as const;

export function assembly(model: THREE.Group, scene: THREE.Scene) {
  // A pale guide keeps the target visible even at £0. Draw it behind the
  // solid parts so it never obscures the open interior during assembly.
  const guide = model.clone();
  const wash = new THREE.MeshBasicMaterial({
    color: 0x42516b,
    transparent: true,
    opacity: 0.05,
  });
  guide.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    mesh.castShadow = false;
    mesh.material = wash;
    mesh.renderOrder = -1;
  });
  scene.add(guide);

  const parts = stages.map(([name, start, end, axis]) => {
    const part = model.getObjectByName(name)!;
    const bounds = new THREE.Box3().setFromObject(part, true);
    const plane = new THREE.Plane();
    plane.normal.set(0, 0, 0);
    plane.normal[axis] = -1;

    // The GLB shares finishes across assemblies. Each needs its own cut.
    part.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh)) return;
      mesh.material = mesh.material.clone();
      mesh.material.clippingPlanes = [plane];
      mesh.material.clipShadows = true;
    });

    return (progress: number) => {
      part.visible = progress > start;
      const t = THREE.MathUtils.clamp((progress - start) / (end - start), 0, 1);
      plane.constant = THREE.MathUtils.lerp(
        bounds.min[axis],
        bounds.max[axis] + 0.001,
        t,
      );
    };
  });

  return (progress: number) => {
    guide.visible = progress < 1;
    for (const update of parts) update(progress);
  };
}

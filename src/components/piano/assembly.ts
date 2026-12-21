import * as THREE from "three";

// Each row is one rigid assembly from scripts/grand-piano.py, its interval
// on the savings bar and its starting offset from the final fit (metres).
const stages = [
  ["frame", 0, 0.16, 0, 0.85, 0],
  ["strings", 0.13, 0.3, 0, 0.95, 0],
  ["action", 0.27, 0.41, 0, 0.55, 0.32],
  ["keyboard", 0.39, 0.53, 0, 0.07, 0.72],
  ["case", 0.51, 0.68, 0, 0.84, 0],
  ["finish", 0.65, 0.79, 0, 0, 0.36],
  ["bench", 0.65, 0.79, 0, 0, 0.36],
  ["prop", 0.76, 0.88, 0.57, 0.32, 0],
  ["lid", 0.85, 1, -0.24, 0.38, 0],
] as const;

export function assembly(model: THREE.Group, scene: THREE.Object3D) {
  // Keep a faint outline of the destination while parts move into place.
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

  const parts = stages.map(([name, start, end, x, y, z]) => {
    const part = model.getObjectByName(name);
    // In Character mode the bench is independent of the savings animation.
    if (!part && name === "bench") return () => {};
    if (!part) throw new Error("Missing piano part " + name);
    const seated = part.position.clone();
    const offset = new THREE.Vector3(x, y, z);
    // Isolate the short entrance fade from other parts sharing this finish.
    const materials: THREE.Material[] = [];
    part.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh)) return;
      mesh.material = mesh.material.clone();
      materials.push(mesh.material);
    });

    return (progress: number) => {
      part.visible = progress > start;
      if (!part.visible) return;
      // Always work from the exported pose so reversing the scrub is exact.
      const t = THREE.MathUtils.smoothstep(progress, start, end);
      part.position.copy(seated).addScaledVector(offset, 1 - t);
      const opacity = THREE.MathUtils.smoothstep(t, 0, 0.18);
      for (const material of materials) {
        material.transparent = opacity < 1;
        material.opacity = opacity;
      }
    };
  });

  return (progress: number) => {
    guide.visible = progress >= 0 && progress < 1;
    model.visible = progress > 0;
    if (model.visible) {
      for (const update of parts) update(progress);
    }
  };
}

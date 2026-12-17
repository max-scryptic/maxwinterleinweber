import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { shadow, signature, studio } from "./studio";

const home = { yaw: 1.02, pitch: 0.38 };
const openAngle = 0.56;
const milestones: Record<string, number> = {
  frame: 1,
  strings: 2,
  action: 3,
  case: 4,
  lid: 5,
  prop: 5,
  finish: 6,
};

export type View = { stage: number; lid: boolean; firstKey: number | null };

export async function createScene(canvas: HTMLCanvasElement) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.loadAsync("/piano/grand.glb");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const environment = studio(renderer);
  scene.environment = environment.texture;
  const sun = new THREE.DirectionalLight(0xfff5e1, 1.85);
  sun.position.set(3, 6, 4);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.002;
  sun.shadow.bias = -0.0003;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -3;
  sun.shadow.camera.right = sun.shadow.camera.top = 3;
  sun.shadow.camera.far = 16;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(model, sun);
  const camera = new THREE.PerspectiveCamera(25, 1, 0.01, 30);
  const lid = model.getObjectByName("lid")!;
  const prop = model.getObjectByName("prop")!;
  const keys = new Map<number, THREE.Object3D>();
  const keyMaterials = new Map<
    number,
    { material: THREE.MeshStandardMaterial; original: THREE.Color }
  >();
  const faces: THREE.Mesh[] = [];
  const parts = model.children.map((node) => {
    const midi = Number(node.name.match(/^key(\d+)$/)?.[1]);
    if (midi) keys.set(midi, node);
    node.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.receiveShadow = true;
        child.castShadow = true;
        if (midi) {
          child.receiveShadow = false;
          child.material = child.material.clone();
          keyMaterials.set(midi, {
            material: child.material,
            original: child.material.color.clone(),
          });
        }
        faces.push(child);
        child.userData.note = midi;
        child.userData.lid = node === lid;
      }
    });
    return { node, stage: midi ? 3 : milestones[node.name] };
  });
  const floor = shadow(false);
  const stool = shadow(true);
  const logo = signature();
  const sideLogo = signature();
  sideLogo.rotation.y = Math.PI / 2;
  sideLogo.position.set(0.7855, 0.815, -0.55);
  sideLogo.scale.set(0.315, 0.079, 1);
  scene.add(floor, stool, logo, sideLogo);

  let view: View = { stage: 6, lid: true, firstKey: null };
  let orbit = { ...home };
  let aspect = 1;
  let zoom = 0;
  let keyCenter = 0;
  let frame = 0;
  const held = new Set<number>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let lastTime = 0;
  const focus = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const position = new THREE.Vector3();

  // Sample the silhouette in world space once. Framing stays steady when
  // the lid closes, keys move, or the model switches to a construction stage.
  lid.rotation.z = openAngle;
  prop.rotation.z = 0.74;
  model.updateMatrixWorld(true);
  const silhouette: THREE.Vector3[] = [];
  for (const mesh of faces) {
    const attr = mesh.geometry.attributes.position;
    for (let i = 0; i < attr.count; i += 20) {
      silhouette.push(
        new THREE.Vector3()
          .fromBufferAttribute(attr, i)
          .applyMatrix4(mesh.matrixWorld),
      );
    }
  }

  function aim() {
    const yaw = orbit.yaw * (1 - zoom);
    const pitch = THREE.MathUtils.lerp(orbit.pitch, 1.16, zoom);
    direction.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    // Frame the projected silhouette in the view plane. The close-up uses
    // a narrower field of view to keep the keyboard easy to hit.
    const distance = 6;
    focus.set(0, 0.81, -1).lerp(position.set(keyCenter, 0.728, -0.08), zoom);
    camera.position.copy(focus).addScaledVector(direction, distance);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    const bounds = new THREE.Box3();
    if (zoom < 1) {
      for (const p of silhouette) {
        position.copy(p).applyMatrix4(camera.matrixWorldInverse);
        bounds.expandByPoint(position.multiplyScalar(-distance / position.z));
      }
    }
    const size = bounds.getSize(position);
    const wide = Math.max(size.x * 1.14, size.y * aspect * 1.14);
    const width = THREE.MathUtils.lerp(wide, 0.191, zoom);
    const center = bounds.getCenter(position).multiplyScalar(1 - zoom);
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(width / (2 * aspect * distance)),
    );
    camera.setViewOffset(
      width,
      width / aspect,
      center.x,
      -center.y,
      width,
      width / aspect,
    );
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time: number) {
    frame = 0;
    const dt = lastTime ? (time - lastTime) / 1000 : 1 / 60;
    lastTime = time;
    function approach(current: number, target: number, speed: number) {
      if (reduced.matches || Math.abs(current - target) < 0.0002) return target;
      request();
      return THREE.MathUtils.damp(current, target, speed, dt);
    }
    zoom = approach(zoom, view.firstKey === null ? 0 : 1, 12);
    if (view.firstKey !== null) {
      const first = keys.get(view.firstKey)!;
      const last = keys.get(view.firstKey + 12)!;
      keyCenter = (first.position.x + last.position.x) / 2;
    }
    const previousAngle = lid.rotation.z;
    lid.rotation.z = approach(lid.rotation.z, view.lid ? openAngle : 0, 8);
    // The prop folds down before the lid and rises as it reaches full height.
    prop.rotation.z =
      Math.PI / 2 - (Math.PI / 2 - 0.74) * (lid.rotation.z / openAngle) ** 2;
    for (const [midi, key] of keys) {
      key.rotation.x = approach(key.rotation.x, held.has(midi) ? 0.069 : 0, 45);
    }
    if (previousAngle !== lid.rotation.z) sun.shadow.needsUpdate = true;
    if (!frame) lastTime = 0;
    aim();
    renderer.render(scene, camera);
  }

  const outline = new THREE.LineBasicMaterial({
    color: 0x886334,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const drawings = new Map<THREE.Mesh, THREE.LineSegments>();
  function setView(next: View) {
    view = next;
    sun.shadow.needsUpdate = true;
    if (view.stage < 5) {
      lid.rotation.z = openAngle;
      prop.rotation.z = 0.74;
    }
    for (const { node, stage } of parts) {
      node.visible = stage <= view.stage;
      // Wire outlines follow the same transformations as their solid parts.
      node.traverse((child) => {
        if (!(child instanceof THREE.Mesh) || stage === 2 || stage === 6)
          return;
        if (!node.visible && !drawings.has(child)) {
          const line = new THREE.LineSegments(
            new THREE.EdgesGeometry(child.geometry, 35),
            outline,
          );
          drawings.set(child, line);
          scene.add(line);
        }
        const line = drawings.get(child);
        if (line) {
          line.visible = !node.visible;
          child.updateWorldMatrix(true, false);
          line.matrixAutoUpdate = false;
          line.matrix.copy(child.matrixWorld);
          line.matrixWorldNeedsUpdate = true;
        }
      });
    }
    floor.visible = view.stage >= 1;
    stool.visible = view.stage >= 6;
    logo.visible = view.stage >= 3;
    sideLogo.visible = view.stage >= 4;
    request();
  }

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    request();
  });
  resize.observe(canvas);
  const ray = new THREE.Raycaster();
  return {
    setView,
    reset() {
      orbit = { ...home };
      request();
    },
    drag(dx: number, dy: number) {
      orbit.yaw -= dx * 0.011;
      orbit.pitch = THREE.MathUtils.clamp(
        orbit.pitch + dy * 0.009,
        0.065,
        1.38,
      );
      request();
    },
    hit(x: number, y: number) {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((x - box.left) * 2) / box.width - 1,
          1 - ((y - box.top) * 2) / box.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(faces, false).find(({ object }) => {
        for (let p: THREE.Object3D | null = object; p; p = p.parent)
          if (!p.visible) return false;
        return true;
      });
      if (hit?.object.userData.lid) return "lid";
      return hit?.object.userData.note as number | undefined;
    },
    press(midi: number, down: boolean) {
      const key = keyMaterials.get(midi);
      if (key) {
        key.material.color.copy(key.original);
        if (down) key.material.color.setHex(0xe5ad4a);
        key.material.emissive.setHex(down ? 0x89520a : 0);
      }
      if (down) held.add(midi);
      else held.delete(midi);
      request();
    },
    dispose() {
      resize.disconnect();
      cancelAnimationFrame(frame);
      sun.shadow.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}

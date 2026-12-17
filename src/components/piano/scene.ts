import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { assembly } from "./assembly";
import { pianoFire } from "./fire";
import { shadow, signature, studio } from "./studio";

export async function createScene(canvas: HTMLCanvasElement) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.loadAsync("/piano/grand.glb");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.localClippingEnabled = true;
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
  const floor = shadow(false);
  const stool = shadow(true);
  const logo = signature();
  const sideLogo = signature();
  sideLogo.rotation.y = Math.PI / 2;
  sideLogo.position.set(0.7855, 0.815, -0.55);
  sideLogo.scale.set(0.315, 0.079, 1);
  scene.add(floor, stool, logo, sideLogo);

  // Start close to the angle of the photograph, with the keyboard on the left.
  let yaw = 0.88;
  let pitch = 0.105;
  const focus = new THREE.Vector3(0, 0.81, -1);
  const position = new THREE.Vector3();
  const bounds = new THREE.Box3();
  const silhouette: THREE.Vector3[] = [];
  model.updateMatrixWorld(true);
  model.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    part.castShadow = true;
    part.receiveShadow = true;
    const vertices = part.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i += 12) {
      silhouette.push(
        new THREE.Vector3()
          .fromBufferAttribute(vertices, i)
          .applyMatrix4(part.matrixWorld),
      );
    }
  });

  const assemble = assembly(model, scene);
  const fire = pianoFire();
  scene.add(fire.flames);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let progress = 1;
  let assembled = -1;
  let cameraDirty = true;

  // Fit the projected outline to the same square as the photo at every angle.
  let frame = 0;
  function fitCamera() {
    const distance = 6;
    camera.position
      .setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw)
      .add(focus);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    bounds.makeEmpty();
    for (const p of silhouette) {
      position.copy(p).applyMatrix4(camera.matrixWorldInverse);
      bounds.expandByPoint(position.multiplyScalar(-distance / position.z));
    }
    const size = bounds.getSize(position);
    const width = Math.max(size.x, size.y) * 1.18;
    const center = bounds.getCenter(position);
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(width / (2 * distance)),
    );
    camera.setViewOffset(width, width, center.x, -center.y, width, width);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time: number) {
    frame = 0;
    if (cameraDirty) {
      fitCamera();
      cameraDirty = false;
    }
    // Debt previews show the whole instrument burning. Only recalculate
    // shadows when the geometry changes, never for the flicker alone.
    const build = progress < 0 ? 1 : progress;
    if (build !== assembled) {
      assemble(build);
      assembled = build;
      floor.material.opacity = THREE.MathUtils.smoothstep(build, 0, 0.12);
      stool.material.opacity = THREE.MathUtils.smoothstep(build, 0.73, 0.8);
      logo.visible = sideLogo.visible = build >= 0.73;
      sun.shadow.needsUpdate = true;
    }
    const heat = Math.max(0, -progress);
    fire.update(heat, reducedMotion.matches ? 0 : time / 1000);
    renderer.render(scene, camera);
    if (heat && !reducedMotion.matches) schedule();
  }

  function setProgress(value: number) {
    progress = value;
    schedule();
  }

  function rotate(dx: number, dy: number) {
    yaw -= dx * 0.011;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.009, 0.04, 1.38);
    cameraDirty = true;
    schedule();
  }

  let pointer: { id: number; x: number; y: number } | undefined;
  const events = new AbortController();
  const options = { signal: events.signal };
  reducedMotion.addEventListener("change", schedule, options);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (pointer?.id !== e.pointerId) return;
      rotate(e.clientX - pointer.x, e.clientY - pointer.y);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      pointer = undefined;
    },
    options,
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dy = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
      if (!dx && !dy) return;
      e.preventDefault();
      rotate(dx * 16, dy * 16);
    },
    options,
  );

  const resize = new ResizeObserver(() => {
    const width = canvas.clientWidth;
    if (!width) return;
    renderer.setSize(width, width, false);
    cancelAnimationFrame(frame);
    render(performance.now());
    // Leave the photo in place until the first frame is ready.
    canvas.style.opacity = "1";
  });
  resize.observe(canvas);

  function dispose() {
    events.abort();
    resize.disconnect();
    cancelAnimationFrame(frame);
    sun.shadow.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
    environment.dispose();
    renderer.dispose();
  }

  return { setProgress, dispose };
}

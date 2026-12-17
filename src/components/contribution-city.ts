import * as THREE from "three";

import type { Day } from "@/lib/github";
import { currentTheme, watchTheme } from "@/lib/theme";

// One instanced draw for the entire calendar. Local coordinates keep the
// windows the same size on short buildings and skyscrapers.
const vertexShader = `
  varying vec3 tint;
  varying vec3 face;
  varying vec2 tile;
  varying float height;
  varying float id;
  void main() {
    tint = instanceColor;
    face = normal;
    tile = uv;
    height = instanceMatrix[1].y;
    id = float(gl_InstanceID);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = `
  uniform float selected;
  uniform bool night;
  uniform float through;
  uniform vec3 emptyLot;
  varying vec3 tint;
  varying vec3 face;
  varying vec2 tile;
  varying float height;
  varying float id;
  void main() {
    bool activeDay = abs(id - selected) < .5;
    vec3 base = activeDay ? vec3(1., .55, .09) : tint;
    if (id > through + .5) base = emptyLot * (night ? .44 : 1.08);
    vec3 color = base;
    if (face.y > .5) {
      // Light roof caps and darker walls keep adjacent towers distinct.
      if (height > .2) {
        vec2 edge = min(tile, 1. - tile);
        float rim = 1. - smoothstep(.02, .12, min(edge.x, edge.y));
        color = mix(base, vec3(1.), .08 + rim * .29);
      }
    } else {
      float side = abs(face.x) > .5 ? .75 : .36;
      color *= side * (.48 + .52 * tile.y);
      if (height > .2) {
        // Fade the windows out when a facade is only a few pixels wide.
        float detail = 1. - smoothstep(.035, .095, fwidth(tile.x));
        vec2 uv = tile * vec2(3., max(2., floor(height * 3.)));
        vec2 pane = abs(fract(uv) - .5);
        float light = fract(sin(dot(floor(uv), vec2(41.3, 13.1)) + id) * 1457.);
        vec3 glass = night && light > .84 ? vec3(.85, .95, .55) : base;
        vec2 mask = 1. - smoothstep(vec2(.12, .08), vec2(.27, .21), pane);
        color = mix(color, glass, .32 * detail * mask.x * mask.y);
        float edge = min(tile.x, 1. - tile.x);
        color *= .5 + .5 * smoothstep(.0, .075, edge);
      }
    }
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

export function createCity(
  canvas: HTMLCanvasElement,
  marker: HTMLSpanElement,
  days: Day[],
  inspect: (index: number | null) => void,
  onPlayback: (state: { index: number; playing: boolean }) => void,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const scene = new THREE.Scene();
  const uniforms = {
    selected: { value: -1 },
    night: { value: false },
    through: { value: 0 },
    emptyLot: { value: new THREE.Color() },
  };
  const blocks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
    days.length,
  );
  scene.add(blocks);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const matrix = new THREE.Matrix4();
  const roof = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  let first = 0;
  let peak = 0;
  let yaw = 0;
  let pitch = 0;
  let frame = 0;
  let started: number | null = null;
  let playing = false;
  let lastFrame = 0;
  let elapsedInDay = 0;
  let dirty = true;
  let lots: { x: number; z: number; height: number; riseAt: number }[] = [];

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function paint() {
    const style = getComputedStyle(document.documentElement);
    const night = currentTheme() === "dark";
    uniforms.night.value = night;
    const palette = [1, 2, 3, 4].map(
      (n) => new THREE.Color(style.getPropertyValue(`--contrib-${n}`).trim()),
    );
    uniforms.emptyLot.value.set(night ? 0x424847 : 0xe4e9e7);
    palette.unshift(uniforms.emptyLot.value);
    lots.forEach((_, i) =>
      blocks.setColorAt(i, palette[days[first + i].level]),
    );
    blocks.instanceColor!.needsUpdate = true;
    schedule();
  }

  // Frame the fully grown city, so the camera stays still as towers rise.
  function fit() {
    camera.position.setFromSphericalCoords(80, Math.PI / 2 - pitch, yaw);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const { x, z, height } of lots) {
      bounds.expandByPoint(
        point.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse),
      );
      bounds.expandByPoint(
        point.set(x, height, z).applyMatrix4(camera.matrixWorldInverse),
      );
    }
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(point);
    const half = Math.max(size.y + 1.7, (size.x + 1.7) / aspect) * 0.53;
    camera.left = center.x - half * aspect;
    camera.right = center.x + half * aspect;
    // Reserve space above the tallest roof for its count marker.
    const markerSpace = (half * 26) / canvas.clientHeight;
    camera.bottom = center.y - half + markerSpace;
    camera.top = center.y + half + markerSpace;
    camera.updateProjectionMatrix();
    schedule();
  }

  function select(index: number) {
    if (uniforms.selected.value === index) return;
    uniforms.selected.value = index;
    inspect(index < 0 ? null : first + index);
    schedule();
  }

  function reset() {
    // Look along the long side of the full calendar on narrow screens.
    const yearAngle = canvas.clientWidth < 480 ? -1.04 : -0.44;
    yaw = first === 0 ? yearAngle : 0.63;
    pitch = 0.74;
    select(-1);
    fit();
  }

  function show(start: number) {
    first = start;
    const visible = days.slice(start);
    const offset = new Date(visible[0].date).getUTCDay();
    const weeks = Math.ceil((visible.length + offset) / 7);
    peak = visible.reduce(
      (best, day, i) => (day.count > visible[best].count ? i : best),
      0,
    );
    const max = Math.max(1, visible[peak].count);
    // Square-root scaling keeps quiet days visible beside the peak.
    const tallest = Math.min(10, weeks * 0.3 + 3);
    lots = visible.map((day, i) => ({
      riseAt: -Infinity,
      x: Math.floor((i + offset) / 7) - (weeks - 1) / 2,
      z: ((i + offset) % 7) - 3,
      height: day.count ? 0.4 + Math.sqrt(day.count / max) * tallest : 0.12,
    }));
    blocks.count = lots.length;
    seek(lots.length - 1);
    started = performance.now();
    paint();
    reset();
  }

  // The timeline uses day indices within the current range. Keep every
  // lot in place so seeking and rotating never change the camera framing.
  function seek(index: number, play = false) {
    started = null;
    playing = play;
    elapsedInDay = 0;
    lastFrame = performance.now();
    uniforms.through.value = index;
    for (const lot of lots) lot.riseAt = -Infinity;
    if (play) lots[index].riseAt = lastFrame;
    select(-1);
    onPlayback({ index, playing });
    dirty = true;
    schedule();
  }

  function togglePlayback() {
    const index = uniforms.through.value;
    if (!playing && index === lots.length - 1) return seek(0, true);
    playing = !playing;
    lastFrame = performance.now();
    select(-1);
    onPlayback({ index, playing });
    dirty = true;
    schedule();
  }

  // Linger on busy days and move quickly through long stretches of empty
  // tiles. A small frame cap keeps a background tab from skipping the year.
  function advance(time: number) {
    elapsedInDay += THREE.MathUtils.clamp(time - lastFrame, 0, 150);
    lastFrame = time;
    const activeMs = THREE.MathUtils.clamp(10000 / lots.length, 65, 210);
    let index = uniforms.through.value;
    while (playing) {
      const duration = days[first + index].count ? activeMs : activeMs * 0.22;
      if (elapsedInDay < duration) break;
      elapsedInDay -= duration;
      if (index === lots.length - 1) {
        playing = false;
      } else {
        index++;
        lots[index].riseAt = time - elapsedInDay;
      }
    }
    if (index !== uniforms.through.value || !playing) {
      uniforms.through.value = index;
      onPlayback({ index, playing });
    }
    dirty = true;
    if (playing) schedule();
  }

  function render(time: number) {
    frame = 0;
    if (playing) advance(time);
    const through = uniforms.through.value;
    if (started !== null || dirty) {
      const elapsed = started === null || motion.matches ? 940 : time - started;
      lots.forEach(({ x, z, height, riseAt }, i) => {
        const delay = (i / lots.length) * 390;
        const t =
          playing && !motion.matches && Number.isFinite(riseAt)
            ? THREE.MathUtils.smoothstep(time, riseAt, riseAt + 180)
            : THREE.MathUtils.smoothstep(elapsed, delay, delay + 550);
        const h = i > through ? 0.12 : THREE.MathUtils.lerp(0.12, height, t);
        matrix.makeScale(0.72, h, 0.72).setPosition(x, h / 2, z);
        blocks.setMatrixAt(i, matrix);
      });
      blocks.instanceMatrix.needsUpdate = true;
      blocks.computeBoundingSphere();
      marker.style.opacity = !playing && elapsed > 500 ? "1" : "0";
      if (elapsed < 940) schedule();
      else started = null;
      dirty = false;
    }

    const selected = uniforms.selected.value;
    const focus = through < lots.length - 1 ? through : peak;
    blocks.getMatrixAt(selected < 0 ? focus : selected, matrix);
    roof.set(0, 0.5, 0).applyMatrix4(matrix);
    renderer.render(scene, camera);
    roof.project(camera);
    marker.style.left = `${(roof.x + 1) * 50}%`;
    marker.style.top = `${(1 - roof.y) * 50}%`;
  }

  const events = new AbortController();
  const options = { signal: events.signal };
  let drag:
    | { id: number; x: number; y: number; yaw: number; pitch: number }
    | undefined;

  function pick(event: PointerEvent) {
    if (playing) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const hit = ray.intersectObject(blocks)[0]?.instanceId ?? -1;
    select(hit <= uniforms.through.value ? hit : -1);
  }

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
      pick(e);
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return pick(e);
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) < 4) return;
      select(-1);
      yaw = drag.yaw - dx * 0.009;
      pitch = THREE.MathUtils.clamp(drag.pitch + dy * 0.008, 0.12, 1.5);
      fit();
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      drag = undefined;
    },
    options,
  );
  canvas.addEventListener(
    "pointerleave",
    (e) => {
      if (e.pointerType === "mouse") select(-1);
    },
    options,
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      const selected = uniforms.selected.value;
      const last = uniforms.through.value;
      const i = selected >= 0 ? selected : last < lots.length - 1 ? last : peak;
      const keys: Record<string, number> = {
        Home: 0,
        End: last,
        ArrowLeft: i - 1,
        ArrowRight: i + 1,
        ArrowDown: i - 7,
        ArrowUp: i + 7,
      };
      if (e.key === "Escape") return reset();
      if (!Object.hasOwn(keys, e.key)) return;
      e.preventDefault();
      if (playing) togglePlayback();
      select(THREE.MathUtils.clamp(keys[e.key], 0, last));
    },
    options,
  );

  const resize = new ResizeObserver(() => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    fit();
  });
  resize.observe(canvas);
  const unwatch = watchTheme(paint);
  show(0);

  function dispose() {
    events.abort();
    resize.disconnect();
    unwatch();
    cancelAnimationFrame(frame);
    blocks.dispose();
    blocks.geometry.dispose();
    blocks.material.dispose();
    renderer.dispose();
  }

  return { show, reset, seek, togglePlayback, dispose };
}

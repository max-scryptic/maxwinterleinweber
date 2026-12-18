import * as THREE from "three";

import type { Day } from "@/lib/github";
import { currentTheme, watchTheme } from "@/lib/theme";
import { paintSky } from "./city-sky";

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
  uniform float space;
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
    if (id > through + .5) base = mix(tint, emptyLot * .44, space);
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
        vec3 glass = light > .84 ? vec3(.85, .95, .55) : base;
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

type CityElements = {
  canvas: HTMLCanvasElement;
  marker: HTMLSpanElement;
  panel: HTMLElement;
  calendar: HTMLElement;
  stage: HTMLElement;
  sky: HTMLCanvasElement;
};

export function createCity(
  { canvas, marker, panel, calendar, stage, sky }: CityElements,
  days: Day[],
  inspect: (index: number | null) => void,
  onPlayback: (state: { index: number; playing: boolean }) => void,
  onSettled: (open: boolean) => void,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  paintSky(sky);
  const card = sky.closest("article")!;
  const grid = calendar.querySelector<HTMLElement>("[data-calendar-grid]")!;
  const controls = panel.querySelector<HTMLElement>("[data-playback]")!;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const scene = new THREE.Scene();
  const uniforms = {
    selected: { value: -1 },
    space: { value: 0 },
    through: { value: 0 },
    emptyLot: { value: new THREE.Color(0x47526a) },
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
  let yaw = 0;
  let pitch = 0;
  let frame = 0;
  let progress = 0;
  let target = 1;
  let transitioning = true;
  let previousTime = 0;
  let tileSize = 0.72;
  let playing = false;
  let lastFrame = 0;
  let elapsedInDay = 0;
  let dirty = true;

  const offset = new Date(days[0].date).getUTCDay();
  const weeks = Math.ceil((days.length + offset) / 7);
  const max = Math.max(1, ...days.map((day) => day.count));
  // Square-root scaling keeps quiet days visible beside the peak.
  const tallest = Math.min(8.5, weeks * 0.3 + 3);
  const lots = days.map((day, i) => ({
    riseAt: -Infinity,
    x: Math.floor((i + offset) / 7) - (weeks - 1) / 2,
    z: ((i + offset) % 7) - 3,
    height: day.count ? 0.4 + Math.sqrt(day.count / max) * tallest : 0.12,
  }));

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function palette(source: HTMLElement, empty: THREE.Color) {
    const style = getComputedStyle(source);
    return [
      empty,
      ...[1, 2, 3, 4].map(
        (n) => new THREE.Color(style.getPropertyValue(`--contrib-${n}`).trim()),
      ),
    ];
  }

  const cityColors = palette(canvas, uniforms.emptyLot.value);
  const colors = cityColors.map(() => new THREE.Color());
  let gridColors: THREE.Color[];

  function paint() {
    colors.forEach((color, level) => {
      color.lerpColors(
        gridColors[level],
        cityColors[level],
        uniforms.space.value,
      );
    });
    days.forEach((day, i) => blocks.setColorAt(i, colors[day.level]));
    blocks.instanceColor!.needsUpdate = true;
  }

  function updateTheme() {
    gridColors = palette(
      calendar,
      new THREE.Color(currentTheme() === "dark" ? 0x262626 : 0xebebeb),
    );
    paint();
    schedule();
  }

  // Frame the fully grown city, so the camera stays still as towers rise.
  function fit() {
    const tilt = THREE.MathUtils.smoothstep(progress, 0.09, 0.65);
    camera.position.setFromSphericalCoords(
      80,
      Math.max(0.0001, (Math.PI / 2 - pitch) * tilt),
      yaw * tilt,
    );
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
    // At the start, match the DOM grid exactly, including any horizontal
    // scrolling on mobile. A top-down orthographic view maps weeks to X.
    if (tilt < 1) {
      const rect = grid.getBoundingClientRect();
      const viewport = canvas.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(grid).columnGap);
      const step = (rect.width + gap) / weeks;
      const left = (viewport.left - rect.left - rect.width / 2) / step;
      const top = (rect.top + rect.height / 2 - viewport.top) / step;
      const mix = (from: number, to: number) =>
        THREE.MathUtils.lerp(from, to, tilt);
      camera.left = mix(left, camera.left);
      camera.right = mix(left + viewport.width / step, camera.right);
      camera.top = mix(top, camera.top);
      camera.bottom = mix(top - viewport.height / step, camera.bottom);
      tileSize = mix(1 - gap / step, 0.78);
    } else {
      tileSize = 0.78;
    }
    camera.updateProjectionMatrix();
    schedule();
  }

  function select(index: number) {
    if (uniforms.selected.value === index) return;
    uniforms.selected.value = index;
    inspect(index < 0 ? null : index);
    schedule();
  }

  function reset() {
    // Look along the long side of the full calendar on narrow screens.
    yaw = canvas.clientWidth < 480 ? -0.97 : -0.17;
    pitch = 0.68;
    select(-1);
    fit();
  }

  // Keep every lot in place so seeking never changes the camera framing.
  function seek(index: number, play = false) {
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
      const duration = days[index].count ? activeMs : activeMs * 0.22;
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

  function expand(open: boolean) {
    // Take the short way back even after several full rotations.
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    target = open ? 1 : 0;
    transitioning = true;
    previousTime = 0;
    if (playing) togglePlayback();
    select(-1);
    schedule();
  }

  // One reversible clock drives the handoff, camera tilt and building rise.
  function transition(time: number) {
    const delta = previousTime ? Math.min(80, time - previousTime) : 0;
    previousTime = time;
    progress = motion.matches
      ? target
      : THREE.MathUtils.clamp(
          progress + (target ? delta / 1150 : -delta / 850),
          0,
          1,
        );
    // First cover the original squares, then fade their labels. Keeping
    // one layer opaque prevents a flash of the card between the grids.
    const fade = THREE.MathUtils.smoothstep(progress, 0, 0.055);
    const space = THREE.MathUtils.smoothstep(progress, 0.08, 0.6);
    const grow = THREE.MathUtils.smoothstep(progress, 0.08, 0.75);
    if (space !== uniforms.space.value) {
      uniforms.space.value = space;
      paint();
    }
    fit();
    const height = THREE.MathUtils.lerp(
      calendar.offsetHeight,
      panel.offsetHeight,
      grow,
    );
    stage.style.height = `${height}px`;
    // Let the page show through before the stars emerge above the glow.
    card.style.setProperty(
      "--frame-opacity",
      String(1 - THREE.MathUtils.smoothstep(progress, 0, 0.32)),
    );
    card.style.setProperty(
      "--sky-opacity",
      String(THREE.MathUtils.smoothstep(progress, 0.16, 0.68)),
    );
    sky.style.opacity = String(
      THREE.MathUtils.smoothstep(progress, 0.32, 0.94),
    );
    calendar.style.opacity = String(
      1 - THREE.MathUtils.smoothstep(progress, 0.055, 0.1),
    );
    panel.style.opacity = String(fade);
    controls.style.opacity = String(
      THREE.MathUtils.smoothstep(progress, 0.7, 1),
    );
    dirty = true;
    if (progress !== target) schedule();
    else {
      transitioning = false;
      onSettled(target === 1);
    }
  }

  function render(time: number) {
    frame = 0;
    if (transitioning) transition(time);
    if (playing) advance(time);
    const through = uniforms.through.value;
    if (dirty) {
      lots.forEach(({ x, z, height, riseAt }, i) => {
        const delay = 0.44 + (i / lots.length) * 0.21;
        const t =
          playing && !motion.matches && Number.isFinite(riseAt)
            ? THREE.MathUtils.smoothstep(time, riseAt, riseAt + 180)
            : THREE.MathUtils.smoothstep(progress, delay, delay + 0.35);
        const h =
          THREE.MathUtils.lerp(0.015, 0.12, progress) +
          (i > through ? 0 : (height - 0.12) * t);
        matrix.makeScale(tileSize, h, tileSize).setPosition(x, h / 2, z);
        blocks.setMatrixAt(i, matrix);
      });
      blocks.instanceMatrix.needsUpdate = true;
      blocks.computeBoundingSphere();
      marker.style.opacity = playing
        ? "0"
        : String(THREE.MathUtils.smoothstep(progress, 0.88, 1));
      dirty = false;
    }

    const selected = uniforms.selected.value;
    blocks.getMatrixAt(selected < 0 ? through : selected, matrix);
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
      const i = selected >= 0 ? selected : last;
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
    if (!transitioning) stage.style.height = `${panel.offsetHeight}px`;
    fit();
  });
  resize.observe(panel);
  const unwatch = watchTheme(updateTheme);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  uniforms.through.value = days.length - 1;
  updateTheme();
  reset();

  function dispose() {
    card.style.removeProperty("--frame-opacity");
    card.style.removeProperty("--sky-opacity");
    stage.style.height = "";
    calendar.style.opacity = "";
    events.abort();
    resize.disconnect();
    unwatch();
    cancelAnimationFrame(frame);
    blocks.dispose();
    blocks.geometry.dispose();
    blocks.material.dispose();
    renderer.dispose();
  }

  return { expand, seek, togglePlayback, dispose };
}

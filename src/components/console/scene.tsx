import {
  Canvas,
  useFrame,
  useThree,
  extend,
  useLoader,
} from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Suspense, useEffect, useMemo, useRef } from "react";
import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  MathUtils,
  OrthographicCamera,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import {
  isScore,
  isScan,
  floor,
  maxAt,
  shot,
  between,
  type View,
} from "./views";
import type { Walker } from "./walking";
import { loaderPeriod, monitorFragment, screensaver } from "./display";
import { standbyGlass } from "./tv-art";
import { sticker, projects } from "./projects";
import { Block } from "./shapes";
import { AudioRack } from "./audio-rack";
import { Discs } from "./discs";
import { Cushion } from "./cushion";
import { ClubLights } from "./club-lights";
import { Television } from "./television";
import { Pixels } from "./pixels";
import type { StudioState } from "./studio";
import { Character, Seat } from "./interior";
import { Room } from "./room";
import { monitorFrame, tubeSize, type Layout } from "./placement";

const Rounded = extend(RoundedBoxGeometry);
type Props = {
  layout: Layout;
  studio: StudioState;
  hover: number | null;
  index: number;
  inserted: boolean;
  loading: boolean;
  onArrival: (view: View) => void;
  onDock: () => void;
  framed: boolean;
  onUndock: () => void;
  onReady: (ready: boolean) => void;
  onRest: () => void;
};

const trim = "#b8af9d",
  dark = "#302e31",
  red = "#ff5124";
function Monitor({
  progress,
  reduced,
  layout,
  loading,
}: {
  progress: React.RefObject<number>;
  layout: Layout;
  loading: boolean;
  reduced: MediaQueryList;
}) {
  const glass = useMemo(() => standbyGlass(), []);
  useEffect(() => () => glass.dispose(), [glass]);
  const tube = useRef<ShaderMaterial>(null);
  const elapsed = useRef(0);
  const uniforms = useMemo(
    () => ({
      glass: { value: glass },
      transfer: { value: 0 },
      loaderScale: { value: 1 },
      loading: { value: 0 },
      phase: { value: 0 },
      center: { value: new Vector2() },
      tint: { value: new Color() },
    }),
    [glass],
  );
  useFrame((_, delta) => {
    if (!tube.current) return;
    const u = tube.current.uniforms;
    // The bar is 84 of the tube's 256 virtual pixels before scaling.
    const frame = monitorFrame(layout);
    u.loaderScale.value =
      (frame.loader * 256) / (84 * tubeSize.width * frame.unit);
    u.loading.value = Number(loading);
    u.phase.value = reduced.matches
      ? 0
      : (performance.now() % loaderPeriod) / loaderPeriod;
    // Freeze the bounce once the cartridge seats. The camera and the
    // loader share a timeline, including when the cartridge is ejected.
    u.transfer.value = Math.max(
      0,
      (progress.current - cartridgeSeated) / (1 - cartridgeSeated),
    );
    if (!reduced.matches && !u.transfer.value)
      elapsed.current += Math.min(delta, 0.25);
    const mark = screensaver(reduced.matches ? 0 : elapsed.current);
    u.center.value.set(mark.x, mark.y);
    u.tint.value.set(mark.color);
  });
  return (
    <group scale={[1.22, 1, 1]}>
      <Block
        at={[0, 0.15, 0]}
        size={[3.72, 0.29, 2.1]}
        radius={0.12}
        color={trim}
      />
      <Block at={[0, 0.34, 0]} size={[3.3, 0.26, 1.94]} color="#70685c" />
      <Block
        at={[0, 2.14, -0.68]}
        size={[4.13, 3.35, 2.46]}
        radius={0.28}
        color="#cfc6b5"
      />
      <Block
        at={[0, 2.14, 0.15]}
        size={[4.37, 3.62, 1.6]}
        radius={0.18}
        color={trim}
      />
      <Block at={[0, 2.14, 0.48]} size={[4.43, 3.71, 1.02]} radius={0.17} />
      <Block
        at={[0, 2.35, 0.983]}
        size={[4.08, 2.99, 0.16]}
        radius={0.08}
        color={trim}
      />
      <Block
        at={[0, 2.35, 1.04]}
        size={[3.94, 2.88, 0.16]}
        radius={0.08}
        color="#4a443e"
      />
      <Block
        at={[0, 2.35, 1.09]}
        size={[3.83, 2.76, 0.18]}
        radius={0.09}
        color="#181720"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i}>
          <Block
            at={[-1.5 + i * 0.27, 3.818, -1.16]}
            size={[0.1, 0.014, 0.94]}
            color="#4a4251"
            radius={0}
          />
          <Block
            at={[-2.067, 2.82, -1.72 + i * 0.092]}
            size={[0.018, 1.14, 0.04]}
            color="#4a4251"
            radius={0}
          />
        </group>
      ))}
      <mesh position={[0, 2.35, 1.117]}>
        <Rounded args={[3.68, 2.6, 0.18, 4, 0.09]} />
        <shaderMaterial
          ref={tube}
          uniforms={uniforms}
          vertexShader={`
            varying vec2 screenUV;
            void main() {
              screenUV = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
          `}
          fragmentShader={monitorFragment}
          toneMapped={false}
        />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => (
        <Block
          key={i}
          at={[-1.9 + 0.076 * i, 0.611, 0.995]}
          size={[0.037, 0.19, 0.025]}
          color="#6c6357"
          radius={0.01}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <Block
          key={i}
          at={[0.76 + i * 0.22, 0.62, 1.005]}
          size={[0.165, 0.11, 0.085]}
          color="#81796f"
          radius={0.025}
        />
      ))}
      <Block
        at={[1.49, 0.62, 1]}
        size={[0.09, 0.05, 0.04]}
        radius={0.016}
        color="#88d860"
      />
      <Block at={[1.82, 0.62, 1]} size={[0.34, 0.24, 0.1]} color={dark} />
      <Block at={[1.82, 0.62, 1.055]} size={[0.26, 0.175, 0.09]} color={red} />
    </group>
  );
}

function Deck() {
  return (
    <>
      <Block
        at={[0, 0.145, 0]}
        size={[3.05, 0.27, 2.02]}
        radius={0.08}
        color="#524e4b"
      />
      <Block
        at={[0, 0.33, 0]}
        size={[3.43, 0.34, 2.34]}
        radius={0.1}
        color={trim}
      />
      <Block at={[0, 0.5, 0]} size={[3.42, 0.12, 2.31]} color={dark} />
      <Block at={[0, 0.735, 0]} size={[3.48, 0.4, 2.39]} radius={0.09} />
      <Block at={[0, 0.927, -0.23]} size={[2.62, 0.064, 0.76]} color={trim} />
      <Block
        at={[0, 0.957, -0.23]}
        size={[2.26, 0.035, 0.39]}
        color="#252127"
      />
      <Block
        at={[0, 0.979, -0.23]}
        size={[2.12, 0.023, 0.247]}
        color="#0d0c12"
      />
      <Block at={[-1.05, 0.94, 0.69]} size={[0.89, 0.04, 0.53]} color={dark} />
      <Block at={[-1.05, 1.01, 0.69]} size={[0.78, 0.16, 0.43]} color={red} />
      <Block
        at={[-0.33, 0.975, 0.69]}
        size={[0.36, 0.12, 0.43]}
        color="#898481"
      />
      {Array.from({ length: 10 }, (_, i) => (
        <Block
          key={i}
          at={[0.48 + i * 0.105, 0.936, 0.71]}
          size={[0.052, 0.01, 0.53]}
          color="#6b6259"
          radius={0.004}
        />
      ))}
      {[-1, 1].map((i) => (
        <Block
          key={i}
          at={[i * 0.52, 0.73, 1.194]}
          size={[0.67, 0.191, 0.065]}
          color={dark}
        />
      ))}
      <Block
        at={[-1.38, 0.73, 1.196]}
        size={[0.12, 0.065, 0.024]}
        color={red}
      />
    </>
  );
}

function Cartridge({ index }: { index: number }) {
  const art = useLoader(TextureLoader, sticker(index));
  return (
    <>
      <Block
        at={[0, 0, 0]}
        size={[1.94, 1.8, 0.249]}
        radius={0.07}
        color={dark}
      />
      <Block at={[0, 0.736, 0]} size={[2.03, 0.27, 0.29]} color="#48454a" />
      {[-1, 0, 1].map((i) => (
        <Block
          key={i}
          at={[0, 0.736 + i * 0.067, 0.143]}
          size={[1.97, 0.026, 0.015]}
          radius={0.005}
          color="#1f1d24"
        />
      ))}
      <Block
        at={[0, -0.03, 0.124]}
        size={[1.774, 1.09, 0.021]}
        radius={0.01}
        color="#19181c"
      />
      <mesh position={[0, -0.03, 0.14]}>
        <planeGeometry args={[1.68, 0.97]} />
        <meshBasicMaterial
          map={art}
          map-colorSpace={SRGBColorSpace}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.734, 0.13]} rotation={[0, 0, Math.PI]}>
        <circleGeometry args={[0.082, 3, Math.PI / 2]} />
        <meshBasicMaterial color="#bcb8af" />
      </mesh>
    </>
  );
}

const smooth = (x: number, a: number, b: number) =>
  MathUtils.smoothstep(x, a, b);
const monitorScale = 1.05;
const cartridgeSeated = 0.49;
// Progress per second. The cartridge keeps time with its sound until it seats,
// then the camera hurries to the screen. Ejecting runs at the first pace.
const insertPace = 1 / 2.28;
const zoomPace = 1 / 1.1;
// Fade the frame in over the last of the zoom, while the camera is settling.
const frameAt = 0.84;
// On eject, keep the frame until the camera has backed off far enough to show
// the 3D casing. At its closest, the dark tube can cover the whole window.
const releaseAt = 0.97;
const { lerp } = MathUtils;

// The visitor and seat share the desk fade in mouse mode. While walking,
// only the visitor needs to clear the camera at other stations.
function fade(group: Group | null, opacity: number, desk = 0, coverage = 1) {
  if (!group) return;
  group.visible = opacity > 0 && coverage > 0;
  group.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const material = mesh.material;
    const pixels = material.userData.coverage;
    if (pixels) {
      pixels.value = coverage;
      mesh.castShadow = coverage > 0.5;
    }
    material.opacity =
      (pixels ? 1 : coverage) *
      opacity *
      lerp(1, material.side === DoubleSide ? 0.1 : 0.19, desk);
    const faded = material.opacity < 1;
    // Leave the transparent badge art and contact shadows alone.
    if (
      material instanceof MeshStandardMaterial &&
      material.transparent !== faded
    ) {
      material.transparent = faded;
      material.depthWrite = !faded;
      material.needsUpdate = true;
    }
  });
}

// Where he is heading after a tap on the floor.
function WalkMarker({ walker }: { walker: Walker }) {
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const to = walker.heading;
    ring.current.visible = !!to;
    if (!to) return;
    ring.current.position.set(to[0], floor + 0.07, to[1]);
    ring.current.scale.setScalar(1 + 0.12 * Math.sin(clock.elapsedTime * 7));
  });
  return (
    <mesh ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.72, 1.02, 24]} />
      <meshBasicMaterial color="#ffe5bd" transparent opacity={0.85} />
    </mesh>
  );
}

function Hardware({
  layout,
  studio,
  index,
  hover,
  inserted,
  loading,
  onDock,
  framed,
  onUndock,
  onRest,
  onArrival,
}: Props) {
  const wake = useThree((state) => state.invalidate);
  // A shared link can open at any stop.
  const initial = shot(studio.view, layout, studio.pan, studio.angle);
  const seat = useRef<Group>(null);
  const actor = useRef<Group>(null);
  const walker = studio.walker;
  useEffect(() => walker?.onMove(wake), [walker, wake]);
  const journey = useRef({
    walking: false,
    returning: false,
    coverage: 1,
    pendingArrival: false,
    visibility: 1,
    startVisibility: 1,
    turn: 0,
    startTurn: 0,
    startDesk: 0,
    desk: 0,
    ghost: 0,
    view: studio.view,
    start: initial,
    duration: 0.85,
    current: initial,
    time: 1,
  });
  const carts = useRef<(Group | null)[]>([]);
  const deckScale = layout.compact ? 0.71 : 0.81;
  const progress = useRef(0);

  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  useEffect(() => {
    wake();
  }, [layout, hover, studio, wake]);

  // Keep both the meters and the character moving during playback.
  const portrait =
    isScan(studio.view) || studio.view === "about" || studio.view === "badge";
  // Rain and snow need a smoother beat than the breathing and the lamps do.
  const falling = !!studio.sky.weather?.strength;
  const interval =
    studio.rave ||
    (studio.playing &&
      (portrait ||
        ["desk", "room", "player", "mixer", "piano"].includes(studio.view)))
      ? 40
      : studio.view === "desk"
        ? 66
        : studio.view === "activity"
          ? 80
          : ["room", "piano", "savings"].includes(studio.view)
            ? falling && studio.view === "room"
              ? 80
              : 125
            : 0;
  useEffect(() => {
    let timer: number | undefined;
    function resume() {
      window.clearInterval(timer);
      if (interval && !inserted && !reduced.matches && !document.hidden)
        timer = window.setInterval(wake, interval);
      wake();
    }
    resume();
    reduced.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearInterval(timer);
      reduced.removeEventListener("change", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [inserted, interval, wake, reduced]);

  // Update the lens before the lifted savings note follows it.
  useFrame(({ camera, invalidate }, delta) => {
    const cam = camera as OrthographicCamera;
    const prev = progress.current;
    const still = reduced.matches;
    const dt = Math.min(delta, 0.09);
    // Keep to the clock on a slow machine, or the wait for a website grows
    // with every dropped frame. Only the first frame of a move needs the
    // tighter limit, since its delta includes the idle time before it.
    const real = Math.min(delta, 0.25);
    const pace = inserted
      ? lerp(insertPace, zoomPace, smooth(prev, cartridgeSeated, 0.65))
      : -insertPace;
    const resting = prev === Number(!inserted);
    const t = (progress.current = still
      ? Number(inserted)
      : MathUtils.clamp(prev + (resting ? dt : real) * pace, 0, 1));
    const zoom = smooth(t, 0.54, 1);

    const moving = t > 0 && t < 1;

    const { deck, monitor, azimuth, pitch } = layout;
    layout.places.forEach(({ at: [x, y, z], yaw, tilt, scale, shelf }, i) => {
      const cart = carts.current[i];
      if (!cart) return;
      const amount = i === index ? t : 0;
      const h = smooth(amount, 0, 0.12);
      const travel = smooth(amount, 0, 0.34);
      const drop = smooth(amount, 0.34, cartridgeSeated);
      const focus = h * (1 - travel);
      const arch = Math.sin(travel * Math.PI);
      // Pull the shelf copy clear of the books before lowering it.
      const height = lerp(3.16, 1.085, drop) * deckScale;
      cart.position.set(
        lerp(x, deck[0], travel) - (shelf ? 0.7 * focus + 0.64 * arch : 0),
        lerp(y, height, travel) +
          (shelf ? 0.07 * focus + 0.24 * arch : 0.47 * focus + 1.33 * arch),
        lerp(z, deck[2] - 0.23 * deckScale, travel) + 0.29 * arch,
      );
      cart.rotation.set(
        lerp(tilt, -pitch, h) * (1 - travel),
        lerp(yaw, -azimuth, h) * (1 - travel),
        0,
        "YXZ",
      );
      cart.scale.setScalar(lerp(scale, deckScale, travel) + 0.12 * focus);
    });
    const orbit = smooth(t, 0.4, 0.88);
    const trip = journey.current;
    const exploring = walker && studio.view === "room";
    if (trip.view !== studio.view || trip.walking !== !!walker) {
      if (trip.view !== studio.view) walker?.approach(studio.view);
      const old = actor.current?.position;
      trip.returning =
        !!old &&
        trip.walking &&
        !walker &&
        Math.hypot(old.x - maxAt[0], old.z - maxAt[2]) > 0.1;
      trip.pendingArrival = true;
      trip.walking = !!walker;
      trip.startTurn = trip.turn;
      trip.startVisibility = trip.visibility;
      trip.duration =
        ["window", "activity"].includes(studio.view) ||
        ["window", "activity"].includes(trip.view)
          ? 1.18
          : isScan(studio.view)
            ? 0.55
            : 0.85;
      trip.view = studio.view;
      trip.startDesk = trip.desk;
      trip.start = trip.current;
      trip.time = 0;
    }
    const atDesk =
      studio.view === "desk" ||
      studio.view === "player" ||
      studio.view === "mixer";
    if (walker?.step(dt, still)) invalidate();
    if (walker?.approaching) {
      // Follow the walk and swivel first. Start the close-up from the last
      // approach frame so it can also be reversed partway through.
      const mix = Math.min(1, dt * 10);
      trip.start = between(trip.current, walker.follow(layout), mix);
      trip.startTurn = lerp(trip.startTurn, 1, mix);
      trip.startVisibility = lerp(trip.startVisibility, 1, mix);
      trip.startDesk = lerp(trip.startDesk, 0, mix);
    } else
      trip.time = still
        ? 1
        : Math.min(1, trip.time + (trip.time ? real : dt) / trip.duration);
    const standingUp =
      exploring &&
      trip.time === 1 &&
      walker.sitting &&
      walker.stand(still ? Infinity : dt);
    const goal = exploring
      ? walker.follow(layout)
      : shot(studio.view, layout, studio.pan, studio.angle);
    if (walker && portrait) {
      goal.focus[0] += walker.x - maxAt[0];
      goal.focus[2] += walker.z - maxAt[2];
    }
    const ease = smooth(trip.time, 0, 1);
    const desk = lerp(trip.startDesk, Number(atDesk), ease);
    // He is a ghost in front of the desk. Let him show while he drinks.
    const ghost = desk * (1 - (walker ? 0.35 : 1) * studio.sip.pose.arm);
    // Clear the seated silhouette before the orbit starts at 0.4, then
    // restore it only after the lens has cleared the chair on eject.
    const hide = walker ? smooth(t, 0.14, 0.37) : zoom;
    if (actor.current) {
      trip.turn = lerp(trip.startTurn, Number(!!walker && !portrait), ease);
      const yaw = walker
        ? MathUtils.euclideanModulo(walker.yaw + 0.27 + Math.PI, 2 * Math.PI) -
          Math.PI
        : 0;
      // Dissolve in place, relocate while fully hidden, then rebuild at home.
      const coverage = trip.returning
        ? 1 - smooth(trip.time, 0, 0.31) + smooth(trip.time, 0.48, 0.96)
        : 1;
      if (!trip.returning || trip.time >= 0.39) {
        actor.current.rotation.y = yaw * trip.turn;
        actor.current.position.set(
          walker?.x ?? maxAt[0],
          walker?.cushionLift ?? 0,
          walker?.z ?? maxAt[2],
        );
      }
      const visibility = lerp(
        trip.startVisibility,
        Number(
          !walker || portrait || exploring || atDesk || studio.view === "piano",
        ),
        ease,
      );
      if (
        visibility !== trip.visibility ||
        ghost !== trip.ghost ||
        t !== prev ||
        coverage !== trip.coverage
      ) {
        fade(actor.current, visibility * (1 - hide), ghost, coverage);
        trip.ghost = ghost;
        trip.coverage = coverage;
        trip.visibility = visibility;
      }
    }
    if (desk !== trip.desk || t !== prev) {
      trip.desk = desk;
      fade(seat.current, 1 - hide, desk);
    }
    trip.current = ease === 1 ? goal : between(trip.start, goal, ease);
    if (trip.time < 1 || standingUp) invalidate();
    else if (trip.pendingArrival) {
      trip.pendingArrival = false;
      onArrival(studio.view);
    }
    const pose = trip.current;
    const look = new Vector3(...pose.focus);
    look.lerp(
      new Vector3(
        monitor[0],
        monitor[1] + 2.35 * monitorScale,
        monitor[2] + 1.2 * monitorScale,
      ),
      orbit,
    );
    cam.rotation.set(
      -pose.pitch * (1 - orbit),
      -pose.azimuth * (1 - orbit),
      0,
      "YXZ",
    );
    cam.position
      .set(-pose.dx / pose.unit, pose.dy / pose.unit, 58)
      .applyQuaternion(cam.quaternion)
      .add(look);
    const frame = monitorFrame(layout);
    cam.zoom = pose.unit * Math.pow(frame.unit / pose.unit, zoom);
    cam.position.y += (frame.dy * zoom) / cam.zoom;
    cam.updateProjectionMatrix();
    if (inserted && t >= frameAt && prev < frameAt) onDock();
    if (framed && t <= releaseAt) onUndock();
    if (t === 0 && prev > 0) onRest();
    if (moving) invalidate();
  }, -1);
  return (
    <group>
      <ClubLights studio={studio} reduced={reduced} />
      <Cushion walker={walker} />
      {walker && <WalkMarker walker={walker} />}
      <Television
        mode={studio.tvMode}
        index={studio.channel}
        pressed={studio.pressed}
      />
      <group ref={seat}>
        <Seat walker={walker} />
      </group>
      <group ref={actor}>
        <group position={[-maxAt[0], 0, -maxAt[2]]}>
          <Character studio={studio} layout={layout} />
        </group>
      </group>
      <Room layout={layout} studio={studio} />
      <group name="player" position={[layout.monitor[0], 0, layout.monitor[2]]}>
        <AudioRack studio={studio} />
      </group>
      <group name="desk" position={layout.monitor} scale={monitorScale}>
        <Monitor
          progress={progress}
          reduced={reduced}
          layout={layout}
          loading={loading}
        />
      </group>
      <Discs
        layout={layout}
        tracks={studio.tracks}
        loaded={studio.track}
        onReady={studio.onDiscReady}
        reduced={reduced}
        fx={studio.fx}
      />
      <group position={layout.deck} scale={deckScale}>
        <Deck />
      </group>
      {projects.map((item, i) => (
        <group
          name={`cart-${i}`}
          key={item.name}
          ref={(el) => {
            carts.current[i] = el;
          }}
        >
          <Cartridge index={i} />
        </group>
      ))}
    </group>
  );
}

// Studio input uses the DOM controls and stage, never mesh raycasting.
// Avoid connecting a second set of listeners after the canvas unmounts.
const studioEvents = () => ({ enabled: false, priority: 0 });

export default function Scene(props: Props) {
  return (
    <Canvas
      events={studioEvents}
      orthographic
      shadows="basic"
      camera={{ position: [0, 0, 32], near: 0.1, far: 125 }}
      frameloop="demand"
      dpr={1}
      gl={{ antialias: false, alpha: false }}
      flat
    >
      <color attach="background" args={["#181426"]} />
      <Suspense fallback={null}>
        <Hardware {...props} />
        <Pixels
          reading={
            isScan(props.studio.view) ||
            isScore(props.studio.view) ||
            [
              "about",
              "player",
              "mixer",
              "badge",
              "videos",
              "piano",
              "activity",
              "window",
            ].includes(props.studio.view)
          }
          onReady={props.onReady}
          highlight={
            props.inserted
              ? null
              : props.hover !== null
                ? `cart-${props.hover}`
                : props.studio.highlight
          }
        />
      </Suspense>
    </Canvas>
  );
}

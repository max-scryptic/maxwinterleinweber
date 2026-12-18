"use client";

import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Group } from "three";

import { Nebula } from "@/components/nebula";
import { Starfield } from "@/components/starfield";
import { REDUCED_MOTION, useMediaQuery } from "@/hooks/use-media-query";
import { CAMERA_RISE, FOV, opening } from "@/lib/figure";

// Radians per second: one revolution of the sky roughly every twelve minutes.
// Slow enough that it is only noticeable by having changed.
const SKY_TURN = (Math.PI * 2) / 720;

// Far enough for the sky sphere and every star to be inside the frustum, near
// enough that the figure can still be zoomed right up to.
const NEAR = 0.1;
const FAR = 1500;

function Sky({ still }: { still: boolean }) {
  const group = useRef<Group>(null);

  useFrame((_, delta) => {
    if (still || !group.current) return;
    // Delta is clamped for the same reason as the figure's turn: a tab coming
    // back from the background reports the whole time it was away.
    group.current.rotation.y += SKY_TURN * Math.min(delta, 0.1);
  });

  return (
    // Tilted, so the band of cloud runs across the frame on a slant instead of
    // sitting level with the top of it.
    <group ref={group} rotation={[0.22, 0, 0.14]}>
      <Nebula still={still} />
      <Starfield still={still} />
    </group>
  );
}

/*
 * Reports the first frame the canvas actually puts on screen, which is what the
 * fade up from the painted sky underneath is timed off.
 *
 * Not onCreated, which fires with the context made and nothing drawn on it, and
 * not an effect, which fires before the loop has run at all: either would start
 * the fade against an empty buffer and reach full strength somewhere in the
 * middle of compiling the shaders. useFrame runs before the frame it belongs
 * to, so the report is put off one further, to a frame that can only run once
 * this one has been drawn.
 */
function FirstLight({ onLit }: { onLit: () => void }) {
  const reported = useRef(false);

  useFrame(() => {
    if (reported.current) return;
    reported.current = true;
    requestAnimationFrame(onLit);
  });

  return null;
}

function SpaceCanvas({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  const still = useMediaQuery(REDUCED_MOTION);
  const backdrop = !children;

  // Where the camera stands on the first frame, before the canvas has measured
  // itself. Read once, when the canvas builds its camera; every frame after
  // that the controls inside the figure's own chunk have it, and correct it
  // against the real shape of the frame.
  const start = opening();

  const frame = useRef<HTMLCanvasElement>(null);

  // Whether the canvas has a sky on it yet. Until it does the painted one in
  // the frame behind is what is showing, and this is what crosses from the one
  // to the other.
  const [lit, setLit] = useState(false);
  const light = useCallback(() => setLit(true), []);

  /*
   * Stop rendering while the sky is off screen. The portrait and the city
   * can both be open at once, in different sections of the page.
   */
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting),
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <Canvas
      ref={frame}
      className={className}
      // Held back until there is something on it, then brought up over the
      // painted sky in the frame behind, which reads as the sky coming into
      // focus rather than one picture cutting to another.
      style={{
        pointerEvents: backdrop ? "none" : "auto",
        opacity: lit ? 1 : 0,
        transition: still ? "none" : "opacity 700ms ease-out",
      }}
      // Stopped outright while the frame is scrolled out of view, and started
      // again as it comes back.
      frameloop={!inView ? "never" : still && backdrop ? "demand" : "always"}
      // The sky fills every pixel, so there is nothing to composite against
      // and no reason to pay for an alpha channel.
      gl={{ alpha: false, antialias: !backdrop }}
      // The city has its own sharp foreground canvas. Limit the larger
      // decorative background to one shader sample per CSS pixel.
      dpr={backdrop ? 1 : [1, 2]}
      camera={{
        fov: FOV,
        position: [0, start.focus + CAMERA_RISE, start.distance],
        // Aimed at the middle of the figure from the first frame. Giving a
        // rotation is also what stops the canvas from pointing the camera at
        // the origin itself, which is the floor the figure would be standing
        // on and several degrees below where it is about to be looking.
        rotation: [start.pitch, 0, 0],
        near: NEAR,
        far: FAR,
      }}
    >
      <Sky still={still} />

      <FirstLight onLit={light} />

      {children}
    </Canvas>
  );
}

// Hover and playback update the city labels without changing the sky.
export default memo(SpaceCanvas);

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  Group,
  ShaderMaterial,
  Scene,
  InstancedMesh,
  MathUtils,
  Matrix4,
  OrthographicCamera,
  Raycaster,
  Vector2,
} from "three";
import { lots, type Timeline } from "./city-layout";
import { harbor } from "./harbor";

// Only one draw call for the whole year. The local coordinates repeat
// the windows per storey while the roof follows the real column height.
const vertex = `
 varying vec3 side;
 varying vec3 data;
 varying vec2 wall;
 varying float level;
 varying float number;
 void main(){
   number=float(gl_InstanceID);
   data=instanceColor;
   side=normal;
   wall=uv;
   level=instanceMatrix[1].y;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`;
const fragment = `
 varying vec3 side;
 varying vec3 data;
 varying vec2 wall;
 varying float level;
 varying float number;
 uniform float selected;
 uniform float cursor;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){
   bool highlight=abs(number-selected)<.5;
   float strength=data.r;
   float bright=data.g;
   float seed=data.b;
   vec2 edge=min(wall,1.-wall);
   vec3 facade=mix(vec3(.026,.038,.12),vec3(.012,.28,.30),strength*.85+seed*.25);
   vec3 col=facade*(side.x!=0.?.52:.94);
   bool built=number<=cursor;
   if(side.y>.5){
     col=mix(vec3(.11,.13,.26),vec3(.15,.83,.57),strength);
     if(!built)col=vec3(.011,.013,.047);
     else if(strength==0.) {
       // Paving on empty lots, with a warm strip of light along the kerb.
       col+=vec3(.08,.02,.055)*seed;
       if(edge.y<.14&&wall.x>.28&&wall.x<.72&&seed>.79)col=vec3(.88,.39,.2);
     }
     if(min(edge.x,edge.y)<.06)col*=1.6;
     else if(edge.x>.2&&edge.y>.2&&strength>0.)col*=.55;
     if(edge.x>.29&&edge.y>.29&&strength>0.)col*=1.4;
     if(seed>.66&&edge.y>.32&&strength>0.)col*=.6;
   }else if(level>.2){
     vec2 grid=wall*vec2(4.,max(1.,floor(level*4.)));
     vec2 cell=fract(grid);
     float n=hash(floor(grid)+number);
     if(cell.x>.21&&cell.x<.79&&cell.y>.26&&cell.y<.74){
       vec3 light=n<.28?vec3(1.,.51,.19):vec3(.23,1.,.71);
       col=n<bright*.62+strength*.25?light:col*.47;
     }
     if(edge.x<.042)col=facade*1.52;
     if((1.-wall.y)*level<.1)col=mix(vec3(.13,.25,.36),vec3(.22,.91,.61),bright);
   }
   if(highlight)col=mix(col,vec3(1.,.43,.08),.69)+vec3(.3,.18,.09);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`;

function HarborBlocks({ columns, split }: { columns: number; split: number }) {
  return (
    <>
      {[false, true].map((east) =>
        [-1, 1].map((bank) => {
          const width = east ? columns - split : split;
          const x = (east ? 1 : -1) * ((columns - width) / 2 + 0.8);
          return (
            <group key={x + ":" + bank} position={[x, 0, bank * 4.65]}>
              <mesh position={[0, -0.46, 0]}>
                <boxGeometry args={[width + 0.68, 0.63, 7.68]} />
                <meshBasicMaterial color="#13142e" />
              </mesh>
              <mesh position={[0, -0.12, 0]}>
                <boxGeometry args={[width + 0.73, 0.12, 7.73]} />
                <meshBasicMaterial color="#d78374" />
              </mesh>
              <mesh position={[0, -0.04, 0]}>
                <boxGeometry args={[width + 0.64, 0.08, 7.64]} />
                <meshBasicMaterial color="#2a2446" />
              </mesh>
              {[-1, 1].map((d) => (
                <mesh key={d} position={[0, 0.015, 3.65 * d]}>
                  <boxGeometry args={[width + 0.35, 0.03, 0.063]} />
                  <meshBasicMaterial color="#ffb16e" />
                </mesh>
              ))}
              {Array.from({ length: width }, (_, i) => (
                <mesh key={i} position={[i - width / 2 + 0.5, -0.4, 3.85]}>
                  <boxGeometry args={[0.21, 0.14, 0.035]} />
                  <meshBasicMaterial color="#ffba6f" />
                </mesh>
              ))}
            </group>
          );
        }),
      )}
      {[-1, 1].map((d) => (
        <group key={d}>
          <mesh position={[d * columns * 0.27, -0.11, 0]}>
            <boxGeometry args={[1.2, 0.22, 1.8]} />
            <meshBasicMaterial color="#4d4965" />
          </mesh>
          <mesh position={[split - columns / 2, -0.11, d * 4.65]}>
            <boxGeometry args={[1.15, 0.22, 1.1]} />
            <meshBasicMaterial color="#4d4965" />
          </mesh>
          {[-0.54, 0.54].map((a) => (
            <mesh key={a} position={[d * columns * 0.27 + a, 0.025, 0]}>
              <boxGeometry args={[0.07, 0.05, 1.77]} />
              <meshBasicMaterial color="#ffc987" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

// Keep the two cameras independent. The city sits behind the studio in the
// depth buffer, so the frame and furniture pass in front as we approach.
export function outside(clock: Timeline) {
  let progress = 0;
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  return {
    clock,
    scene: new Scene(),
    camera,
    frame(
      width: number,
      height: number,
      pitch: number,
      yaw: number,
      zoom: number,
    ) {
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.zoom = zoom;
      camera.rotation.set(-pitch, -yaw, 0, "YXZ");
      camera.position
        .set(
          0,
          (height <= 540 ? -2 : width <= 850 ? -14 : 18) / camera.zoom,
          108,
        )
        .applyQuaternion(camera.quaternion);
      camera.position.y += 2.2;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    get progress() {
      return progress;
    },
    move(value: number) {
      progress = value;
    },
  };
}
export type Outside = ReturnType<typeof outside>;

export function City({ city, night }: { city: Outside; night: boolean }) {
  const { clock, camera } = city;
  const { width, height } = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);

  const canvas = useThree((s) => s.gl.domElement);
  const { buildings, columns, split } = useMemo(
    () => lots(clock.days),
    [clock],
  );
  const blocks = useRef<InstancedMesh>(null);
  const texture = useMemo(
    () => harbor(width / height, night),
    [width, height, night],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const uniforms = useMemo(
    () => ({ selected: { value: -1 }, cursor: { value: -1 } }),
    [],
  );
  const material = useRef<ShaderMaterial>(null);
  const marker = useRef<Group>(null);
  const rotation = useRef(0);

  const progress = useRef(clock.last);
  const matrix = useMemo(() => new Matrix4(), []);
  const rendered = useRef<number | null>(null);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  useLayoutEffect(() => {
    const mesh = blocks.current;
    if (!mesh) return;
    buildings.forEach(({ strength, level }, i) =>
      mesh.setColorAt(
        i,
        new Color(strength, level / 4, ((i * 71) % 127) / 127),
      ),
    );
    mesh.instanceColor!.needsUpdate = true;
    rendered.current = null;
    invalidate();
  }, [buildings, invalidate]);
  useEffect(() => clock.subscribe(invalidate), [clock, invalidate]);
  useEffect(() => {
    const ray = new Raycaster(),
      cursor = new Vector2();
    let drag: { x: number; angle: number; moved: boolean } | null = null;
    function inspect(e: PointerEvent) {
      if (!blocks.current || city.progress < 1) return;
      const r = canvas.getBoundingClientRect();
      cursor.set(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      );
      ray.setFromCamera(cursor, camera);
      const id = ray.intersectObject(blocks.current, false)[0]?.instanceId;
      clock.pick(id ?? null);
      canvas.style.setProperty("cursor", id === undefined ? "grab" : "pointer");
    }
    function down(e: PointerEvent) {
      if (city.progress < 1) return;
      drag = { x: e.clientX, angle: rotation.current, moved: false };
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!drag) {
        if (e.pointerType === "mouse") inspect(e);
        return;
      }
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 4) return;
      drag.moved = true;
      clock.pick(null);
      canvas.style.setProperty("cursor", "grabbing");
      rotation.current = drag.angle + dx * 0.008;
      invalidate();
    }
    function up(e: PointerEvent) {
      if (drag && !drag.moved) inspect(e);
      drag = null;
      canvas.style.setProperty("cursor", "grab");
    }
    function leave(e: PointerEvent) {
      if (e.pointerType === "mouse") clock.pick(null);
    }
    function cancel() {
      drag = null;
    }
    canvas.style.setProperty("cursor", "grab");
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", cancel);
    return () => {
      canvas.style.setProperty("cursor", "");
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", cancel);
    };
  }, [camera, canvas, clock, invalidate, city]);
  useFrame((_, dt) => {
    const { playing, index, selected } = clock.get();
    const step = Math.min(0.09, dt);
    const fly = MathUtils.smoothstep(city.progress, 0.37, 1);
    const portrait = width < height * 0.9;
    const yaw = (portrait ? 1.26 : 0.37) + rotation.current + 0.14 * (1 - fly);
    const pitch = (portrait ? 0.85 : 0.56) * (0.52 + 0.48 * fly);
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw));
    const span = columns + 3;
    const scale = Math.min(
      width / (span * c + 18 * s + 1),
      Math.max(145, height - (height <= 540 ? 168 : width <= 850 ? 365 : 270)) /
        ((span * s + 18 * c) * Math.sin(pitch) + 7 * Math.cos(pitch)),
    );
    city.frame(width, height, pitch, yaw, scale * (1 + 1.05 * (1 - fly)));
    if (!blocks.current || !material.current || !marker.current) return;
    if (playing) {
      if (index !== Math.floor(progress.current)) progress.current = index;
      progress.current = Math.min(
        clock.last,
        progress.current + step * (clock.days[index].count ? 19 : 70),
      );
      if (Math.floor(progress.current) !== index)
        clock.advance(Math.floor(progress.current));
      invalidate();
    } else progress.current = index;
    const t = progress.current;
    const highlight =
      selected ?? (playing || index !== clock.last ? Math.floor(t) : -1);
    material.current.uniforms.selected.value = highlight;
    material.current.uniforms.cursor.value = t;
    function heightAt(i: number) {
      const rise =
        playing && !reduced.matches ? MathUtils.smoothstep(t - i, 0, 3) : 1;
      return i > t ? 0.055 : MathUtils.lerp(0.18, buildings[i].height, rise);
    }
    const pin = marker.current;
    pin.visible = selected !== null;
    if (selected !== null) {
      const { x, z } = buildings[selected];
      pin.position.set(x, heightAt(selected), z);
      pin.quaternion.copy(camera.quaternion);
      pin.scale.setScalar(1 / camera.zoom);
    }
    // Pausing also finishes the rise of the most recent towers.
    const key = playing ? t + 1 : -t - 1;
    if (rendered.current === key) return;
    rendered.current = key;
    const mesh = blocks.current;
    buildings.forEach(({ x, z }, i) => {
      const h = heightAt(i);
      matrix.makeScale(0.84, h, 0.84).setPosition(x, h / 2, z);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
  }, 0.5);
  return (
    <>
      <primitive attach="background" object={texture} />
      {buildings.length > 0 && (
        <>
          <HarborBlocks columns={columns} split={split} />
          <instancedMesh
            ref={blocks}
            args={[undefined, undefined, buildings.length]}
            frustumCulled={false}
          >
            <boxGeometry />
            <shaderMaterial
              ref={material}
              vertexShader={vertex}
              fragmentShader={fragment}
              uniforms={uniforms}
              vertexColors={false}
            />
          </instancedMesh>
          <group ref={marker} visible={false}>
            <mesh position={[0, 12, 0]} renderOrder={1}>
              <planeGeometry args={[2, 24]} />
              <meshBasicMaterial
                color="#fff4c9"
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
            <mesh
              position={[0, 29, 0]}
              rotation={[0, 0, Math.PI / 4]}
              renderOrder={2}
            >
              <planeGeometry args={[15, 15]} />
              <meshBasicMaterial
                color="#492244"
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
            <mesh
              position={[0, 29, 0]}
              rotation={[0, 0, Math.PI / 4]}
              renderOrder={3}
            >
              <planeGeometry args={[10, 10]} />
              <meshBasicMaterial
                color="#ffc478"
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
          </group>
        </>
      )}
    </>
  );
}

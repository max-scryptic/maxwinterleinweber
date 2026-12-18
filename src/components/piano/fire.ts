import * as THREE from "three";

// Spread sources over a disc using the golden angle. The centre burns
// first, then the fire widens and grows taller as the debt increases.
export function floorFire() {
  const sources: number[] = [];
  const count = 112;
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(i / count);
    sources.push(r * Math.cos(angle), r * Math.sin(angle), r);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry();
  geometry.index = quad.index;
  geometry.attributes = quad.attributes;
  geometry.setAttribute(
    "source",
    new THREE.InstancedBufferAttribute(new Float32Array(sources), 3),
  );
  const uniforms = { time: { value: 0 }, heat: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 source;
      uniform float time, heat;
      varying float phase, strength;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float seed = 100.0 * fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        phase = seed + time * (6.0 + 2.0 * cos(seed));
        float radius = source.z;
        strength = 1.0 - smoothstep(0.73, 1.0, radius);
        float height = (0.18 + 1.68 * heat) * (1.0 - 0.74 * radius) *
          (0.85 + 0.23 * sin(seed) + 0.16 * sin(phase));
        vec3 p = vec3(source.x, 0.0, source.y) * (0.08 + 0.88 * heat);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        view.y += length(modelMatrix[1].xyz) * height * (1.3 * uv.y - 0.045);
        view.x += length(modelMatrix[0].xyz) * position.x * (0.06 + 0.38 * heat);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float phase, strength;
      varying vec2 vUv;
      void main() {
        float y = vUv.y * 1.3;
        float sway = 0.15 * sin(phase - 8.0 * y) + 0.07 * sin(1.7 * phase - 16.0 * y);
        float x = vUv.x - 0.5 + y * sway;
        float edge = abs(x) / max(0.025, 1.05 - y);
        float core = 1.0 - smoothstep(0.07, 0.36, edge + y * 0.27);
        vec3 color = mix(vec3(1.0, 0.18, 0.015), vec3(1.0, 0.95, 0.45), core);
        float alpha = (1.0 - smoothstep(0.04, 0.44, edge)) *
          smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.45, 1.0, y));
        float rise = fract(phase * 0.14);
        vec2 spark = vec2(x * 0.6, y - 0.33 - rise * 0.92);
        float ember = (1.0 - smoothstep(0.002, 0.014, length(spark))) * (1.0 - rise);
        gl_FragColor = vec4(color, (alpha * 0.76 + ember) * strength);
      }`,
  });
  const flames = new THREE.Mesh(geometry, material);
  flames.frustumCulled = false;
  flames.position.set(0, 0, -1);
  flames.visible = false;
  // A soft pool of reflected light anchors the flames to the studio floor.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float alpha = 1.0 - smoothstep(0.15, 1.0, d);
          gl_FragColor = vec4(1.0, 0.36, 0.03, alpha * 0.65);
        }`,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.renderOrder = -1;
  flames.add(glow);

  function update(heat: number, time: number) {
    flames.visible = heat > 0;
    uniforms.heat.value = heat;
    uniforms.time.value = time;
    glow.scale.setScalar(0.3 + 2.65 * heat);
  }

  return { flames, update };
}

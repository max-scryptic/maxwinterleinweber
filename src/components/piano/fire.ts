import * as THREE from "three";

// A single draw of upright, camera-facing flames attached to the soundboard,
// keyboard and rim. More debt spreads the fire out from the centre.
export function pianoFire() {
  // Each source holds x, y, z and the heat threshold for ignition.
  const sources: number[] = [];
  for (let i = 0; i < 31; i++) {
    const x = (i / 30 - 0.5) * 1.46;
    sources.push(x, 0.93, -0.66, Math.abs(x) * 0.6);
    sources.push(x, 0.735, -0.055, 0.22 + Math.abs(x) * 0.7);
    const z = -0.37 - (i / 30) * 2.1;
    const rim = 0.78 - 0.55 * THREE.MathUtils.smoothstep(-z, 0.85, 2.25);
    sources.push(rim, 0.955, z, 0.12 - z * 0.28);
    sources.push(-0.74, 0.97, z, 0.24 - z * 0.23);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry();
  geometry.index = quad.index;
  geometry.attributes = quad.attributes;
  geometry.setAttribute(
    "source",
    new THREE.InstancedBufferAttribute(new Float32Array(sources), 4),
  );
  const uniforms = { time: { value: 0 }, heat: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 source;
      uniform float time, heat;
      varying float phase, strength;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float seed = 100.0 * fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        phase = seed + time * (6.0 + 2.0 * cos(seed));
        strength = smoothstep(source.w, source.w + 0.22, heat);
        float height = (0.1 + 0.74 * heat) * strength *
          (0.72 + 0.31 * sin(seed) + 0.19 * sin(phase));
        vec3 p = source.xyz;
        p.y += height * (1.3 * uv.y - 0.08 + 0.05 * cos(seed));
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        view.x += position.x * strength * (0.12 + 0.19 * heat);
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
  flames.visible = false;
  const light = new THREE.PointLight(0xff550c, 0, 3);
  light.position.set(0.3, 1.1, -0.65);
  flames.add(light);

  function update(heat: number, time: number) {
    flames.visible = heat > 0;
    uniforms.heat.value = heat;
    uniforms.time.value = time;
    light.intensity = heat * (4 + Math.sin(time * 11));
  }

  return { flames, update };
}

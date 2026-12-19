import type { Outside } from "./city";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  DepthTexture,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  SRGBColorSpace,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Render once at sprite resolution. Depth discontinuities ink the far side
// of a silhouette without adding outlines through the face of the screen.
export function Pixels({
  reading,
  city,
  highlight,
  onReady,
}: {
  reading: boolean;
  city: Outside | null;
  highlight: string | null;
  onReady: (ready: boolean) => void;
}) {
  const presented = useRef(false);
  const { width, height } = useThree((s) => s.size);
  const pass = useMemo(() => {
    const buffer = new WebGLRenderTarget(1, 1, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      colorSpace: SRGBColorSpace,
      depthTexture: new DepthTexture(1, 1),
    });
    // Draw only the selected meshes. Comparing with the room depth keeps
    // books, cables and other foreground objects in front of the glow.
    const mask = new WebGLRenderTarget(1, 1, {
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    });
    const silhouette = new ShaderMaterial({
      depthWrite: false,
      uniforms: { roomDepth: { value: buffer.depthTexture } },
      vertexShader: `void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform sampler2D roomDepth;
        void main(){
          float z=texelFetch(roomDepth,ivec2(gl_FragCoord.xy),0).r;
          if(gl_FragCoord.z>z+.00001)discard;
          gl_FragColor=vec4(1.);
        }`,
    });
    const material = new ShaderMaterial({
      uniforms: {
        glowMask: { value: mask.texture },
        glowing: { value: false },
        sceneColor: { value: buffer.texture },
        depth: { value: buffer.depthTexture },
        stepSize: { value: new Vector2() },
      },
      vertexShader: `varying vec2 tex;
        void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 tex;
        uniform sampler2D sceneColor;
        uniform sampler2D depth;
        uniform vec2 stepSize;
        uniform sampler2D glowMask;
        uniform bool glowing;
        void main(){
          vec2 p=(floor(tex/stepSize)+.5)*stepSize;
          vec2 a=vec2(stepSize.x,0.);
          vec2 b=vec2(0.,stepSize.y);
          float d=texture2D(depth,p).r;
          float nearD=min(min(texture2D(depth,p-a).r,texture2D(depth,p+a).r),
                          min(texture2D(depth,p-b).r,texture2D(depth,p+b).r));
          float edge=smoothstep(.0011,.0028,d-nearD);
          vec3 col=texture2D(sceneColor,p).rgb;
          col=mix(col,vec3(.002,.004,.016),edge*.84);
          if(glowing){
            // The lower resolution copies of the silhouette give a tight
            // blue rim and a softer halo. Preserve the artwork inside it.
            float inside=textureLod(glowMask,p,0.).r;
            float rim=textureLod(glowMask,p,1.4).r;
            float halo=textureLod(glowMask,p,3.2).r;
            float wide=textureLod(glowMask,p,4.3).r;
            vec3 blue=vec3(.018,.32,1.);
            col+=blue*(abs(halo-inside)*.83+abs(wide-inside)*.36);
            col+=vec3(.19,.68,1.)*abs(rim-inside)*1.48;
          }
          vec2 q=tex-.5;
          col*=1.04-.64*dot(q,q);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb=floor(gl_FragColor.rgb*42.+.5)/42.;
        }`,
    });
    return {
      buffer,
      mask,
      silhouette,
      material,
      quad: new FullScreenQuad(material),
      setGlow(enabled: boolean) {
        material.uniforms.glowing.value = enabled;
      },
    };
  }, []);
  useEffect(
    () => () => {
      pass.quad.dispose();
      pass.buffer.dispose();
      pass.mask.dispose();
      pass.silhouette.dispose();
      pass.material.dispose();
    },
    [pass],
  );
  useFrame(({ gl, scene, camera }) => {
    const pixel = reading
      ? Math.max(1, width / 1450)
      : Math.max(1, Math.min(width / 660, height / 400));
    const w = Math.round(width / pixel),
      h = Math.round(height / pixel);
    pass.buffer.setSize(w, h);
    pass.material.uniforms.stepSize.value.set(1 / w, 1 / h);
    gl.setRenderTarget(pass.buffer);
    const flight = city?.progress ?? 0;
    if (city && flight > 0.18) {
      gl.render(city.scene, city.camera);
      if (flight < 0.75) {
        const background = scene.background;
        const clear = gl.autoClear;
        try {
          scene.background = null;
          gl.autoClear = false;
          gl.render(scene, camera);
        } finally {
          gl.autoClear = clear;
          scene.background = background;
        }
      }
    } else gl.render(scene, camera);
    const selected = highlight ? scene.getObjectByName(highlight) : null;
    pass.setGlow(!!selected);
    if (selected) {
      pass.mask.setSize(w, h);
      const layer = 1;
      const previousLayers = camera.layers.mask;
      const shadows = gl.shadowMap.autoUpdate;
      const override = scene.overrideMaterial;
      selected.traverse((object) => {
        if (object instanceof Mesh) object.layers.enable(layer);
      });
      camera.layers.set(layer);
      gl.shadowMap.autoUpdate = false;
      scene.overrideMaterial = pass.silhouette;
      try {
        gl.setRenderTarget(pass.mask);
        gl.render(scene, camera);
      } finally {
        scene.overrideMaterial = override;
        gl.shadowMap.autoUpdate = shadows;
        camera.layers.mask = previousLayers;
        selected.traverse((object) => {
          if (object instanceof Mesh) object.layers.disable(layer);
        });
      }
    }
    gl.setRenderTarget(null);
    pass.quad.render(gl);
    if (!presented.current) {
      presented.current = true;
      onReady(true);
    }
  }, 1);
  return null;
}

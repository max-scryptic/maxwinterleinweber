import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  DepthTexture,
  NearestFilter,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  SRGBColorSpace,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Render once at sprite resolution. Depth discontinuities ink the far side
// of a silhouette without adding outlines through the face of the screen.
export function Pixels() {
  const { width, height } = useThree((s) => s.size);
  const pass = useMemo(() => {
    const buffer = new WebGLRenderTarget(1, 1, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      colorSpace: SRGBColorSpace,
      depthTexture: new DepthTexture(1, 1),
    });
    const material = new ShaderMaterial({
      uniforms: {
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
          vec2 q=tex-.5;
          col*=1.04-.64*dot(q,q);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb=floor(gl_FragColor.rgb*42.+.5)/42.;
        }`,
    });
    return { buffer, material, quad: new FullScreenQuad(material) };
  }, []);
  useEffect(
    () => () => {
      pass.quad.dispose();
      pass.buffer.dispose();
      pass.material.dispose();
    },
    [pass],
  );
  useFrame(({ gl, scene, camera }) => {
    const pixel = Math.max(1, Math.min(width / 660, height / 400));
    const w = Math.round(width / pixel),
      h = Math.round(height / pixel);
    pass.buffer.setSize(w, h);
    pass.material.uniforms.stepSize.value.set(1 / w, 1 / h);
    gl.setRenderTarget(pass.buffer);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    pass.quad.render(gl);
  }, 1);
  return null;
}

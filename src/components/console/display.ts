// The visible glass is 256 by 144 virtual pixels. Leave a small overscan
// margin so the mark clears the curved edges even at a corner.
const colors = ["#86eaff", "#ff9abe", "#ffce80", "#80ffd0", "#b6a0ff"];
export function screensaver(seconds: number) {
  const x = 0.5 + seconds / 5.8;
  const y = 0.5 + seconds / 3.9;
  const bounce = (v: number) => 1 - Math.abs((v % 2) - 1);
  return {
    x: Math.round(34 + 188 * bounce(x)),
    y: Math.round(30 + 84 * bounce(y)),
    color: colors[(Math.floor(x) + Math.floor(y)) % colors.length],
  };
}

export const monitorFragment = `
  varying vec2 screenUV;
  uniform sampler2D glass;
  uniform vec2 center;
  uniform vec3 tint;
  uniform float transfer;
  uniform float loaderScale;

  void main() {
    float dock = smoothstep(0., .35, transfer);
    float scale = mix(1., loaderScale, smoothstep(.15, .95, transfer));
    vec2 pixel = floor((screenUV - .5) * vec2(256., 144.) / scale) + vec2(128.5, 72.5);
    // Scryptic's two offset semicircles in the mark's 24-unit coordinates.
    vec2 logo = mix(center, vec2(128., 81.), dock);
    vec2 p = (pixel - logo) * .4;
    float upper = max(length(p - vec2(-2., 1.)) - 8.5, 1. - p.y);
    float lower = max(length(p - vec2(2., -1.)) - 8.5, 1. + p.y);
    float d = min(upper, lower);
    vec3 mint = vec3(.24, .96, .75);
    vec3 color = texture2D(glass, screenUV).rgb * .56;
    color += mix(tint, mint, dock) * (.17 * exp(-max(d, 0.) * .48) + 1. - step(0., d));

    // The same pixel bar fills as the camera moves in and drains on exit.
    vec2 bar = pixel - vec2(86., 42.);
    if (bar.x >= 0. && bar.x < 84. && bar.y >= 0. && bar.y < 6.) {
      float segment = floor(bar.x / 7.);
      float filled = step(segment + .5, 12. * smoothstep(.25, 1., transfer));
      if (mod(bar.x, 7.) < 6.) color += mint * mix(.09, .9, filled) * dock;
    }
    color *= .88 + .12 * mod(floor(pixel.y), 2.);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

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

// Milliseconds for the light to run along the loading bar and start again.
export const loaderPeriod = 1200;

export const monitorFragment = `
  varying vec2 screenUV;
  uniform sampler2D glass;
  uniform vec2 center;
  uniform vec3 tint;
  uniform float transfer;
  uniform float loaderScale;
  uniform float loading;
  uniform float phase;

  void main() {
    vec2 pixel = floor(screenUV * vec2(256., 144.)) + .5;
    vec3 mint = vec3(.24, .96, .75);
    vec3 color = texture2D(glass, screenUV).rgb * .56;

    // Collapse standby to a scan line without moving or scaling the mark.
    // The cartridge timeline runs backwards on eject, including the wipe.
    float distanceY = abs(pixel.y - 72.);
    if (transfer < .2) {
      vec2 p = (pixel - center) * .4;
      float upper = max(length(p - vec2(-2., 1.)) - 8.5, 1. - p.y);
      float lower = max(length(p - vec2(2., -1.)) - 8.5, 1. + p.y);
      float d = min(upper, lower);
      float edge = 76. * (1. - smoothstep(0., .2, transfer));
      color += tint * (.17 * exp(-max(d, 0.) * .48) + 1. - step(0., d))
        * (1. - smoothstep(edge, edge + 2., distanceY));
      color += mint * .26 * exp(-abs(distanceY - edge) * .85);
    }
    float pulse = smoothstep(.12, .2, transfer) * (1. - smoothstep(.2, .34, transfer));
    color += mint * pulse * exp(-distanceY * .8);

    // A light runs along the bar. It has the size, place and rhythm of
    // .loader in console.module.css, which takes over inside the frame.
    vec2 bar = floor((screenUV - .5) * vec2(256., 144.) / loaderScale) + vec2(42.5, 3.5);
    if (bar.x >= 0. && bar.x < 84. && bar.y >= 0. && bar.y < 6.) {
      float segment = floor(bar.x / 7.);
      float lit = max(0., 1. - fract(phase - segment * .0625) * 4.);
      if (mod(bar.x, 7.) < 6.) color += mint * mix(.09, .9, lit) * smoothstep(.2, .34, transfer) * loading;
    }
    color *= .88 + .12 * mod(floor(pixel.y), 2.);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

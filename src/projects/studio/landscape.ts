export const vertex = `#version 300 es
precision highp float;

uniform sampler2D calibration;
uniform vec2 grid;
uniform vec2 reading;
uniform float phase;
uniform float scale;
uniform float portrait;
out vec3 light;

// Independent, stable grain for each point in the lattice.
vec3 noise3(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

void main() {
  float id = float(gl_VertexID);
  vec2 pixel = vec2(mod(id, grid.x), floor(id / grid.x));
  vec3 seed = noise3(pixel);
  vec2 uv = (pixel + seed.xy * .55) / grid;
  float u = uv.x * 1.4 - .2;
  float v = uv.y;
  vec2 dims = vec2(textureSize(calibration, 0));
  vec2 coord = (vec2(u, v) * (dims - 1.) + .5) / dims;
  float ve = textureLod(calibration, coord, 0.).r * 255.;
  float wave = sin(u * 11. + v * 5. + phase);
  float crossWave = cos(7. * u - 9. * v + phase * 2.);
  float x = .945 - .89 * u - .095 * sin(3.14159 * u) + .125 * (v - .25);
  x += .028 * wave + .016 * crossWave;
  float y = .55 + .21 * x + .36 * sin(3.14159 * x) + .28 * v - (ve - 62.) * .009;
  y += .045 * wave + .052 * crossWave;
  y = mix(y, .48 + .48 * y, portrait);

  vec2 offset = (vec2(u,v) - reading) * vec2(1., .54);
  float beam = exp(-abs(offset.x) * 65.);
  float hit = exp(-dot(offset, offset) * 120.);
  float line = max(1. - step(1., mod(pixel.y, 12.)), 1. - step(1., mod(pixel.x, 20.)));
  float crest = exp(-v * 8.);
  float ripple = .5 + .5 * sin(45. * v + 21. * u + 3. * phase);
  light = mix(vec3(.018,.065,.49), vec3(.11,.28,1.), ripple * .55 + crest * .45);
  light += vec3(.28,.46,.81) * (crest + line * .34);
  light += vec3(.64,.78,1.) * (beam + hit);
  light *= (.13 + .82 * seed.z) * (1. - .86 * v);
  float size = .8 + .87 * seed.z + line * .32;

  // Scatter a small fraction of the surface samples above the ridges.
  if (seed.z < .045) {
    float age = fract(seed.x + phase / 6.2831853 * 2.);
    y -= .55 * age * age;
    x += age * .09 * crossWave;
    light = vec3(.68,.81,1.) * (1. - age) * (.2 + seed.y);
    size = .8 + seed.y;
  }
  light *= 1. - .85 * (1. - smoothstep(.10, .25, abs(x - .5))) * (1. - smoothstep(.73, .9, y));
  gl_Position = vec4(2. * x - 1., 1. - 2. * y, 0., 1.);
  gl_PointSize = size * scale;
}`

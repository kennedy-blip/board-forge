#version 300 es
precision highp float;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uResolution;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 uv = vUv;
  vec2 centered = uv - 0.5;
  float wave = sin((uv.x * 2.1 + uv.y * 1.4) * 3.14159 + uTime * 0.12);
  float glow = exp(-length(centered - vec2(-0.18, 0.22)) * 2.8);
  float pointerGlow = exp(-length(uv - uPointer) * 14.0);
  vec3 deep = vec3(0.025, 0.045, 0.065);
  vec3 teal = vec3(0.045, 0.14, 0.18);
  vec3 color = mix(deep, teal, 0.25 + 0.12 * wave);
  color += vec3(0.015, 0.065, 0.085) * glow;
  color += vec3(0.018, 0.06, 0.07) * pointerGlow;
  outColor = vec4(color, 1.0);
}

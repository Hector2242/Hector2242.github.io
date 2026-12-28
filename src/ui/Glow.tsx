import './quiet.ts';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/** Slow folds of color, after shadergradient's water plane, in the site's maroon. */
const VERTEX = /* glsl */ `
varying vec2 vPlace;
void main() { vPlace = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAGMENT = /* glsl */ `
varying vec2 vPlace;
uniform float uTime;
uniform float uWide;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float height(vec2 p) {
  p += 0.55 * vec2(noise(p * 0.9 + uTime * 0.11), noise(p * 0.9 - uTime * 0.09 + 7.0));
  return noise(p * 1.1 + uTime * 0.05) * 0.68 + noise(p * 2.3 - uTime * 0.07) * 0.32;
}
void main() {
  // Seen at a slant, so the folds run up and to the right.
  vec2 p = vec2(vPlace.x * uWide, vPlace.y);
  p = mat2(0.80, -0.60, 0.60, 0.80) * p * vec2(0.62, 1.55);
  float h = height(p);
  // Slope of the folds against a light from the top left.
  float e = 0.025;
  vec2 slope = vec2(height(p + vec2(e, 0.0)) - h, height(p + vec2(0.0, e)) - h) / e;
  vec3 up = normalize(vec3(-slope * 0.85, 1.0));
  float light = max(dot(up, normalize(vec3(-0.35, 0.75, 0.55))), 0.0);
  float shine = pow(light, 14.0);
  vec3 dark = vec3(0.17, 0.02, 0.07), wine = vec3(0.45, 0.08, 0.20), rose = vec3(0.80, 0.27, 0.33), peach = vec3(1.0, 0.66, 0.48);
  vec3 color = mix(dark, wine, smoothstep(0.15, 0.7, light));
  color = mix(color, rose, smoothstep(0.55, 0.95, light) * smoothstep(0.25, 0.75, h));
  color = mix(color, peach, shine * 0.9);
  // Keep the left side, under the text, deep and calm.
  float open = smoothstep(uWide > 1.0 ? 0.40 : 0.1, 1.0, vPlace.x + 0.2 * (0.5 - vPlace.y) + (uWide > 1.0 ? 0.0 : 0.6 * (0.35 - vPlace.y)));
  color = mix(vec3(0.247, 0.047, 0.114), color, open * (uWide > 1.0 ? 0.96 : 0.6));
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) * 0.025, 1.0);
}`;

function Folds({ moving }: { moving: boolean }) {
  const { size, invalidate } = useThree();
  const material = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTime: { value: 6 }, uWide: { value: 1 } } }), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => { material.uniforms.uWide.value = size.width / size.height; invalidate(); }, [invalidate, material, size, moving]);
  useFrame((_, delta) => {
    if (!moving) return;
    material.uniforms.uTime.value += Math.min(delta, 0.1);
    invalidate();
  });
  return <mesh material={material} frustumCulled={false}><planeGeometry args={[2, 2]} /></mesh>;
}

/** Soft shapes need few pixels, so this draws at half size. */
export default function Glow({ moving }: { moving: boolean }) {
  return <div className="glow" aria-hidden><Canvas flat linear frameloop="demand" dpr={0.5}><Folds moving={moving} /></Canvas></div>;
}

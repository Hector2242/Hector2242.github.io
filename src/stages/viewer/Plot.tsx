import '../../ui/quiet.ts';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SCALE } from '../../scale.ts';
import { COLUMNS, HEIGHTS, ROWS, SPACING, SPOTS } from './readings.ts';

const VERTEX = /* glsl */ `
attribute vec3 spot;
attribute float value;
uniform vec3 uScale[9];
uniform float uSize;
varying vec3 vColor;
void main() {
  float place = clamp(value, 0.0, 1.0) * 8.0;
  int low = int(min(floor(place), 7.0));
  vec3 color = mix(uScale[low], uScale[low + 1], place - float(low));
  // Flat light from above and the front, so a cube reads as a cube.
  float light = normal.y > 0.5 ? 1.0 : (normal.z > 0.5 ? 0.82 : 0.68);
  // Quiet spots recede, but every spot that was measured stays visible.
  vColor = color * light * mix(0.80, 1.0, smoothstep(0.0, 0.12, value));
  // Weak readings shrink to a point, so the strong ones aren't hidden behind them.
  vec3 world = spot + position * uSize * mix(0.28, 0.94, smoothstep(0.01, 0.36, value));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
}`;
const FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, 1.0); }`;

const WIDTH = COLUMNS * SPACING;
const DEPTH = ROWS * SPACING;
/** The three heights are drawn further apart than they were measured, to see between them. */
const LIFT = 3.7;
const TOP = HEIGHTS[HEIGHTS.length - 1] * LIFT + 0.35;

/** Lines around the measured space: the floor with a mark every ten spots, and the corner posts. */
function frame(): Float32Array {
  const [x, z] = [WIDTH / 2, DEPTH / 2];
  const lines: number[] = [];
  const line = (...points: number[]) => lines.push(...points);
  for (let i = 0; i <= 6; i++) { const at = -x + (WIDTH * i) / 6; line(at, 0, -z, at, 0, z); }
  for (let i = 0; i <= 5; i++) { const at = -z + (DEPTH * i) / 5; line(-x, 0, at, x, 0, at); }
  for (const [cx, cz] of [[-x, -z], [x, -z], [-x, z]]) line(cx, 0, cz, cx, TOP, cz);
  line(-x, TOP, -z, x, TOP, -z, -x, TOP, -z, -x, TOP, z);
  return Float32Array.from(lines);
}

interface Turn { around: number; above: number }
const START: Turn = { around: -0.5, above: 0.66 };
/** Half of the camera's angle, from its middle to the top of the picture. */
const HALF_VIEW = Math.tan((14 * Math.PI) / 180);
const MARGIN = 1.04;

/** How far to step back so that the whole space is in the picture, whichever way it's turned. */
function distanceFor(middle: THREE.Vector3, back: THREE.Vector3, wide: number): number {
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
  const up = back.clone().cross(right);
  let far = 0;
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, TOP]) {
    const corner = new THREE.Vector3((x * WIDTH) / 2, y, (z * DEPTH) / 2).sub(middle);
    far = Math.max(far, corner.dot(back) + (MARGIN * Math.abs(corner.dot(right))) / (HALF_VIEW * wide), corner.dot(back) + (MARGIN * Math.abs(corner.dot(up))) / HALF_VIEW);
  }
  return far;
}

function Spots({ values, turn, calm }: { values: Float32Array; turn: RefObject<Turn>; calm: boolean }) {
  const { camera, size, invalidate } = useThree();
  const shown = useMemo(() => new Float32Array(SPOTS), []);
  const geometry = useMemo(() => {
    const cubes = new THREE.InstancedBufferGeometry();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    cubes.setAttribute('position', cube.attributes.position);
    cubes.setAttribute('normal', cube.attributes.normal);
    cubes.setIndex(cube.index);
    const spots = new Float32Array(SPOTS * 3);
    for (let i = 0; i < SPOTS; i++) {
      const layer = Math.floor(i / (COLUMNS * ROWS));
      const row = Math.floor(i / COLUMNS) % ROWS;
      spots.set([((i % COLUMNS) + 0.5) * SPACING - WIDTH / 2, HEIGHTS[layer] * LIFT + 0.06, DEPTH / 2 - (row + 0.5) * SPACING], i * 3);
    }
    cubes.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 3));
    cubes.setAttribute('value', new THREE.InstancedBufferAttribute(shown, 1).setUsage(THREE.DynamicDrawUsage));
    cubes.instanceCount = SPOTS;
    return cubes;
  }, [shown]);
  const uniforms = useMemo(() => ({
    uScale: { value: SCALE.map(([r, g, b]) => new THREE.Vector3(r / 255, g / 255, b / 255)) },
    uSize: { value: SPACING },
  }), []);
  const lines = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(frame(), 3)), []);
  useEffect(() => () => { geometry.dispose(); lines.dispose(); }, [geometry, lines]);
  useEffect(() => invalidate(), [values, size, invalidate]);

  useFrame(() => {
    // Ease every cube toward its new reading.
    const step = calm ? 1 : 0.24;
    let moving = 0;
    for (let i = 0; i < SPOTS; i++) {
      const change = (values[i] - shown[i]) * step;
      shown[i] += change;
      moving = Math.max(moving, Math.abs(change));
    }
    (geometry.attributes.value as THREE.BufferAttribute).needsUpdate = true;
    const { around, above } = turn.current!;
    const middle = new THREE.Vector3(0, TOP * 0.42, 0);
    const back = new THREE.Vector3(Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above));
    camera.position.copy(middle).addScaledVector(back, distanceFor(middle, back, size.width / size.height));
    camera.lookAt(middle);
    if (moving > 0.002) invalidate();
  });

  return (
    <>
      <mesh geometry={geometry} frustumCulled={false}>
        <shaderMaterial vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} />
      </mesh>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color="#ffd9cd" transparent opacity={0.2} />
      </lineSegments>
    </>
  );
}

/** Three layers of readings as colored cubes. Drag them, or use the arrow keys, to look from another side. */
export default function Plot({ values, calm }: { values: Float32Array; calm: boolean }) {
  const turn = useRef<Turn>(START);
  const redraw = useRef(() => {});
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number }>(null);
  const [turned, setTurned] = useState(false);
  const by = (across: number, up: number) => {
    const { around, above } = turn.current;
    turn.current = { around: Math.min(Math.max(around - across * 0.005, -1.25), 1.25), above: Math.min(Math.max(above + up * 0.004, 0.16), 1.35) };
    setTurned(true);
    redraw.current();
  };
  const move = (event: PointerEvent) => {
    if (!last.current) return;
    by(event.clientX - last.current.x, event.clientY - last.current.y);
    last.current = { x: event.clientX, y: event.clientY };
  };
  const press = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[event.key];
    if (!step) return;
    event.preventDefault();
    by(step[0], step[1]);
  };
  const stop = () => { last.current = null; };
  return (
    <>
      <div className="plot" ref={box} role="img" tabIndex={0} aria-label="Three layers of readings above a board with six coils. The arrow keys turn it."
        onKeyDown={press} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); last.current = { x: event.clientX, y: event.clientY }; }}>
        <Canvas flat linear frameloop="demand" dpr={[1, 2]} camera={{ fov: 28, near: 1, far: 80 }} aria-hidden
          onCreated={({ invalidate }) => { redraw.current = invalidate; }}>
          <Spots values={values} turn={turn} calm={calm} />
        </Canvas>
      </div>
      {turned && <button type="button" className="reset" onClick={() => { turn.current = START; setTurned(false); redraw.current(); box.current!.focus({ preventScroll: true }); }}>Reset view</button>}
    </>
  );
}

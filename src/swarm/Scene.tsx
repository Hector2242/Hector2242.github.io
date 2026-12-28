import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { type Grains, type Textures, toTextures } from './grains.ts';
import { Air, Flight, storage } from './flight.ts';
import { COLUMNS } from './pack.ts';
import { CUBE_FRAGMENT, CUBE_VERTEX, HAZE_FRAGMENT, HAZE_VERTEX, LAY_FRAGMENT, LAY_VERTEX, PRESSED, SHADE_FRAGMENT, SHADE_VERTEX } from './shaders.ts';
import { LIGHT, THINGS, turn } from './things.ts';

export const VIEW_ANGLE = 26;
/** How much of the object the wind takes: nothing at rest, and more than everything to be sure. */
const WHOLE = -0.4;
const GONE = 1.7;
/** Seconds after a click when everything is in the air, and the next object can take over. */
const EMPTY = 0.6;
const STEP = 1 / 60;
/** The air is cut into this many cells per reach. */
const CELLS = 50;
/** The pointer drags along what is this close to it, as a share of the object's height. */
const HAND = 0.14;
/** Until somebody reaches for it, a breath of wind now and then takes a few grains off its mane: the first after so many seconds, then this often, this long and this strong. */
const BREATH = { first: 4.5, every: 11, times: 4, long: 0.9, strong: 0.45 };
/** A pointer that rests keeps the grains around it loose for this long, then lets go of them. In seconds. */
const TIRED = [0.8, 1.9];
/** One grain in this many gives off light, and the picture of that light is this many times smaller than the opening. */
const [EVERY, COARSE] = [3, 3];
/** Seconds until everything has come home after the last push. */
const CALM = 5;
/** Grains in the air may rise this far above the object before they fade, less on a phone, where the menu is right above it. In pixels. */
const ABOVE = { wide: 30, narrow: 8 };
/** While the page scrolls away, the object stays behind by this share, so it dissolves in plain sight. */
const LAG = 0.42;
/** How high the bar at the top is once the page has scrolled, and how far below it things fade. In pixels. */
const BAR = { wide: 56, narrow: 48, fade: 16 };
/** The age, in seconds, of an object that starts out whole. */
const GROWN = 3;
/** On a slow machine: how long frames may take, how much slow time in a row is too much, and how long to wait before judging. In seconds. */
const SLOW = { frame: 1 / 28, enough: 0.7, after: 2 };

/** What the visitor does. Plain numbers that the draw loop reads, so moving the pointer doesn't re-render React. */
export interface Controls {
  /** Pixels from the middle of the opening, and whether it's there at all. */
  pointer: { x: number; y: number; here: boolean };
  /** Whether the visitor has reached for the object yet. */
  met: boolean;
  /** The last click. */
  blast: { x: number; y: number; ago: number };
  /** Seconds since the last breath of wind began, and how many there have been. */
  breath: number;
  breaths: number;
  /** Turns the object a little toward the pointer, from -1 to 1. */
  lean: { x: number; y: number };
  /** 0 at the top of the page, 1 once the wind should have taken everything. */
  scroll: number;
  /** How far the opening has scrolled up, in pixels. */
  gone: number;
  /** Which of THINGS is standing there. The draw loop writes this one. */
  shown: number;
}

/** Where the object goes, in pixels from the middle of the opening. */
export interface Room {
  x: number; y: number; width: number; height: number;
  /** The text beside it: left, bottom, right and top. */
  words: [number, number, number, number];
}

/** The three sides of a cube that can face a visitor, as six triangles. */
function threeSides(): THREE.InstancedBufferGeometry {
  const [position, side, index]: number[][] = [[], [], []];
  for (let axis = 0; axis < 3; axis++) {
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const place = [0, 0, 0];
      place[axis] = 0.5;
      place[(axis + 1) % 3] = u / 2;
      place[(axis + 2) % 3] = v / 2;
      position.push(...place);
      side.push(...[0, 1, 2].map((k) => (k === axis ? 1 : 0)));
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => axis * 4 + k));
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(side, 3));
  geometry.setIndex(index);
  geometry.instanceCount = 0;
  return geometry;
}

function disc(): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  return geometry;
}

const texture = () => ({ value: null as THREE.Texture | null });
const smooth = (from: number, to: number, value: number) => { const t = Math.min(Math.max((value - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };
/** Light on top of whatever is there already. */
const ADDED = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
/** The share of the way to go in this step, for something that closes in on its target. */
const share = (rate: number, seconds: number) => 1 - Math.exp(-rate * seconds);

interface SceneProps {
  /** Objects by their place in THINGS, as they finish loading. */
  objects: (Grains | undefined)[];
  room: Room;
  controls: Controls;
  /** False while the opening is off screen. */
  seen: boolean;
  /** Whether it starts out whole, because it took so long to load that a picture of it is there. */
  whole: () => boolean;
  onDraw: () => void;
  onFail: () => void;
}

export function Scene({ objects, room, controls, seen, whole, onDraw, onFail }: SceneProps) {
  const { gl, scene, camera, size, viewport, invalidate, setDpr } = useThree();
  const reach = Math.min(Math.max(size.width * 0.3 + size.height * 0.1, 180), 660);
  // One unit is one pixel at the depth of the object's middle.
  const distance = size.height / 2 / Math.tan((VIEW_ANGLE * Math.PI) / 360);

  const uniforms = useMemo(() => ({
    uHomes: texture(), uOldHomes: texture(), uLooks: texture(), uOldLooks: texture(), uLeans: texture(), uPlaces: texture(), uSpeeds: texture(), uAir: texture(),
    uTurn: { value: new THREE.Matrix3() }, uOldTurn: { value: new THREE.Matrix3() },
    uMiddle: { value: new THREE.Vector3() }, uOldMiddle: { value: new THREE.Vector3() },
    uSize: { value: 1 }, uOldSize: { value: 1 }, uReach: { value: 1 }, uCell: { value: 1 }, uFloor: { value: 0 }, uCeiling: { value: 0 }, uSink: { value: 0 }, uDistance: { value: 1 }, uStand: { value: 1 }, uWords: { value: new THREE.Vector4() }, uPress: { value: 0 },
    uFoot: { value: new THREE.Vector4() }, uShade: { value: 0 }, uHaze: texture(),
    uTime: { value: 0 }, uAge: { value: 0 }, uLoss: { value: WHOLE }, uBlend: { value: 1 },
    uPointer: { value: new THREE.Vector4() }, uHand: { value: 1 }, uBlast: { value: new THREE.Vector3(0, 0, 99) },
    uLight: { value: new THREE.Vector3(...LIGHT).normalize() },
  }), []);

  const flight = useMemo(() => {
    const type = storage(gl);
    return type && new Flight(type, uniforms);
  }, [gl, uniforms]);
  useEffect(() => { if (!flight) onFail(); return () => flight?.dispose(); }, [flight, onFail]);
  const air = useMemo(() => new Air(Math.ceil((size.width / reach) * CELLS), Math.ceil((size.height / reach) * CELLS)), [size.width, size.height, reach]);
  useEffect(() => () => air.dispose(), [air]);

  // The materials keep their own uniforms object, because React Three Fiber copies the ones it is given.
  const drawn = useMemo(() => {
    const shared = { glslVersion: THREE.GLSL3, uniforms };
    return {
      grains: threeSides(), discs: disc(),
      solid: new THREE.ShaderMaterial({ ...shared, vertexShader: CUBE_VERTEX, fragmentShader: CUBE_FRAGMENT, defines: { COLUMNS }, side: THREE.DoubleSide }),
      haze: new THREE.ShaderMaterial({
        ...shared, vertexShader: HAZE_VERTEX, fragmentShader: HAZE_FRAGMENT, defines: { COLUMNS, EVERY, BRIGHT: '0.008' }, ...ADDED,
      }),
      page: new THREE.PlaneGeometry(2, 2),
      laid: new THREE.ShaderMaterial({ ...shared, vertexShader: LAY_VERTEX, fragmentShader: LAY_FRAGMENT, ...ADDED }),
      shade: new THREE.ShaderMaterial({
        ...shared, vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, side: THREE.DoubleSide,
        transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    };
  }, [uniforms]);
  useEffect(() => () => Object.values(drawn).forEach((one) => one.dispose()), [drawn]);

  // The light around glowing grains is blurry anyway, so it's drawn small. That saves a weak graphics card most of the work of a click.
  const haze = useMemo(() => {
    const scene = new THREE.Scene();
    const discs = new THREE.Mesh(drawn.discs, drawn.haze);
    discs.frustumCulled = false;
    scene.add(discs);
    const target = new THREE.WebGLRenderTarget(Math.ceil(size.width / COARSE), Math.ceil(size.height / COARSE), { type: THREE.HalfFloatType, depthBuffer: false });
    return { scene, target };
  }, [drawn, size.width, size.height]);
  useEffect(() => () => haze.target.dispose(), [haze]);

  const textures = useRef<(Textures | undefined)[]>([]);
  useEffect(() => () => { for (const set of textures.current) if (set) Object.values(set).forEach((one) => one.dispose()); textures.current = []; }, []);

  useEffect(() => {
    const lens = camera as THREE.PerspectiveCamera;
    lens.position.set(0, 0, distance);
    lens.near = distance * 0.2;
    lens.far = distance * 3;
    lens.updateProjectionMatrix();
    invalidate();
  }, [camera, distance, invalidate, objects, room, seen]);

  useEffect(() => {
    if (!seen) return;
    const timer = setInterval(() => {
      if (controls.met || controls.breaths >= BREATH.times) clearInterval(timer);
      else if (!document.hidden && controls.gone < 40) { controls.breath = 0; controls.breaths++; invalidate(); }
    }, BREATH.every * 1000);
    return () => clearInterval(timer);
  }, [controls, invalidate, seen]);

  const now = useRef({
    index: -1, time: 0, age: 0, behind: 0, yaw: 0, pitch: 0, awake: 0, resting: true, slow: 0,
    /** Seconds since the pointer last moved, and how much of the haze to draw: none on graphics cards that can't keep up. */
    still: 0, glowing: true,
    /** The hand that stirs the air: whether there is one, where it was, and its speed in pixels per second. */
    hand: { whose: '' as '' | 'visitor', x: 0, y: 0, across: 0, up: 0 },
  });

  useFrame((_, delta) => {
    const state = now.current;
    const { pointer, blast, lean } = controls;
    if (!flight || !objects[Math.max(state.index, 0)]) return;

    // It stays behind the page a little, so there's time to see it go. On a narrow window the text is right below it, so there it scrolls along.
    const behind = size.width > 720 ? controls.gone * LAG : 0;
    /** Turns the object and fits it in the room. */
    const pose = () => {
      const { view, foot } = objects[state.index]!;
      const turned = { yaw: THINGS[state.index].yaw + state.yaw, pitch: THINGS[state.index].pitch + state.pitch };
      const [x, y, z] = [turn([1, 0, 0], turned), turn([0, 1, 0], turned), turn([0, 0, 1], turned)];
      uniforms.uTurn.value.set(x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]);
      const scale = Math.min(room.width / view.width, room.height / view.height);
      uniforms.uMiddle.value.set(room.x - view.x * scale, room.y - view.y * scale - behind, 0);
      uniforms.uSize.value = scale;
      uniforms.uStand.value = -foot.y * scale;
      uniforms.uFoot.value.set(foot.x, foot.y, foot.z, foot.wide);
    };
    const show = (index: number) => {
      const set = (textures.current[index] ??= toTextures(objects[index]!));
      [uniforms.uHomes.value, uniforms.uLooks.value, uniforms.uLeans.value] = [set.homes, set.looks, set.leans];
      drawn.grains.instanceCount = objects[index]!.count;
      drawn.discs.instanceCount = Math.ceil(objects[index]!.count / EVERY);
      state.index = controls.shown = index;
    };

    uniforms.uReach.value = reach;
    uniforms.uCell.value = reach / CELLS;
    uniforms.uHand.value = HAND * room.height;
    const broad = size.width > 720;
    uniforms.uFloor.value = room.y - room.height / 2;
    // Below the menu, wherever that is by now.
    const menu = controls.gone > 0 ? size.height / 2 - controls.gone - (broad ? BAR.wide : BAR.narrow) - BAR.fade : Infinity;
    uniforms.uCeiling.value = Math.min(room.y + room.height / 2 + (broad ? ABOVE.wide : ABOVE.narrow), menu);
    uniforms.uSink.value = smooth(0, 0.15, controls.scroll);
    uniforms.uPress.value = blast.ago < PRESSED ? smooth(0, PRESSED, blast.ago) : 1 - smooth(PRESSED, PRESSED + 0.1, blast.ago);
    uniforms.uWords.value.set(...room.words);
    uniforms.uDistance.value = distance;

    const step = (seconds: number, progress: number, before: { x: number; y: number }) => {
      state.time += seconds;
      if (state.index < 0 && whole()) state.age = GROWN;
      if (!controls.met && state.age < BREATH.first && state.age + seconds >= BREATH.first) { controls.breath = 0; controls.breaths++; }
      state.age += seconds;
      blast.ago += seconds;
      controls.breath += seconds;
      const begin = state.index < 0;
      if (begin) {
        show(0);
        uniforms.uOldLooks.value = uniforms.uLooks.value;
        pose();
      }
      // What it looked like at the last step, for the grains to follow from.
      uniforms.uOldHomes.value = uniforms.uHomes.value;
      uniforms.uOldTurn.value.copy(uniforms.uTurn.value);
      uniforms.uOldMiddle.value.copy(uniforms.uMiddle.value);
      // Scrolling moves the grains along with it, so that alone doesn't shake them loose.
      uniforms.uOldMiddle.value.y -= behind - state.behind;
      state.behind = behind;
      uniforms.uOldSize.value = uniforms.uSize.value;
      const next = (state.index + 1) % THINGS.length;
      if (blast.ago >= EMPTY && blast.ago - seconds < EMPTY && next !== state.index && objects[next]) {
        // Everything is in the air, so it can come down as something else.
        uniforms.uOldLooks.value = uniforms.uLooks.value;
        uniforms.uBlend.value = 0;
        show(next);
      }
      pose();
      uniforms.uBlend.value = Math.min(uniforms.uBlend.value + seconds / 0.8, 1);
      uniforms.uTime.value = state.time;
      uniforms.uAge.value = state.age;
      const loss = Math.max(WHOLE + controls.scroll * (GONE - WHOLE), controls.breath < BREATH.long ? WHOLE + BREATH.strong : WHOLE);
      uniforms.uLoss.value += (loss - uniforms.uLoss.value) * share(7, seconds);

      const { hand } = state;
      const whose = pointer.here ? 'visitor' : '';
      const [x, y] = [before.x + (pointer.x - before.x) * progress, before.y + (pointer.y - before.y) * progress];
      if (!whose || whose !== hand.whose) Object.assign(hand, { whose, x, y, across: 0, up: 0 });
      state.still = Math.hypot(x - hand.x, y - hand.y) > 0.5 ? 0 : state.still + seconds;
      const catchUp = share(28, seconds);
      hand.across += ((x - hand.x) / seconds - hand.across) * catchUp;
      hand.up += ((y - hand.y) / seconds - hand.up) * catchUp;
      const fast = whose ? Math.hypot(hand.across, hand.up) : 0;
      const cell = reach / CELLS;
      const [left, low] = [size.width / 2, size.height / 2];
      const gain = Math.min(1.25, (3 * reach) / Math.max(fast, 1)) / cell;
      air.step(gl, seconds, [(hand.x + left) / cell, (hand.y + low) / cell, (x + left) / cell, (y + low) / cell],
        [hand.across * gain, hand.up * gain], share(26, seconds) * Math.min(fast / (reach * 0.05), 1), Math.max(uniforms.uHand.value / cell, 2.5));
      uniforms.uAir.value = air.speeds;
      Object.assign(hand, { x, y });

      uniforms.uPointer.value.set(x, y, pointer.here ? 1 - smooth(TIRED[0], TIRED[1], state.still) : 0, Math.min(fast / (reach * 0.3), 1));
      uniforms.uBlast.value.set(blast.x, blast.y, blast.ago);
      // It only throws a shadow while it stands there.
      const shade = smooth(0.9, 2.2, state.age) * (1 - smooth(0, 0.3, controls.scroll)) * (blast.ago < 1 ? 0.15 : smooth(1, 2.1, blast.ago) * 0.85 + 0.15);
      uniforms.uShade.value += (shade - uniforms.uShade.value) * share(6, seconds);
      flight.step(gl, seconds, begin);
      const { view } = objects[state.index]!;
      const [wide, high] = [view.width, view.height].map((length) => (length * uniforms.uSize.value) / 2 + uniforms.uHand.value * 2.5);
      const close = pointer.here && state.still < TIRED[1] && Math.abs(x - room.x) < wide && Math.abs(y - room.y) < high;
      if (fast > 4 || close || blast.ago < 1 || state.age < BREATH.first + 0.1 || Math.abs(shade - uniforms.uShade.value) > 0.01 || Math.abs(loss - uniforms.uLoss.value) > 0.004) state.awake = CALM;
    };

    if (seen) {
      // After a rest the clock has run on, so don't try to catch up.
      const seconds = state.resting ? STEP : Math.min(delta, 0.1);
      state.yaw += (lean.x * 0.34 - state.yaw) * share(3.5, seconds);
      state.pitch += (lean.y * 0.12 - state.pitch) * share(3.5, seconds);
      const steps = Math.ceil(seconds / (STEP * 1.5));
      const before = state.hand.whose === 'visitor' ? { x: state.hand.x, y: state.hand.y } : { x: pointer.x, y: pointer.y };
      for (let i = 1; i <= steps; i++) step(seconds / steps, i / steps, before);
      state.awake -= seconds;
      // If it can't keep up: first trade sharpness for speed, then the haze and the finer swirls, then more sharpness.
      if (!state.resting && state.age > SLOW.after) state.slow = delta > SLOW.frame ? state.slow + Math.min(delta, 0.25) : Math.max(state.slow - delta * 2, 0);
      if (state.slow > SLOW.enough) {
        state.slow = 0;
        if (viewport.dpr > 1) setDpr(1);
        else if (state.glowing) { state.glowing = false; air.frugal = true; }
        else if (viewport.dpr === 1) setDpr(0.7);
      }
    }

    [uniforms.uPlaces.value, uniforms.uSpeeds.value] = [flight.places, flight.speeds];
    if (state.glowing) {
      gl.setRenderTarget(haze.target);
      gl.clear();
      gl.render(haze.scene, camera);
      gl.setRenderTarget(null);
    }
    uniforms.uHaze.value = state.glowing ? haze.target.texture : null;
    gl.render(scene, camera);
    onDraw();
    // Nothing is calculated while the object stands still or nobody can see it.
    state.resting = !seen || state.awake <= 0;
    if (!state.resting) invalidate();
  }, 1);

  return (
    <>
      <mesh geometry={drawn.grains} material={drawn.solid} frustumCulled={false} />
      <mesh geometry={drawn.page} material={drawn.shade} frustumCulled={false} />
      <mesh geometry={drawn.page} material={drawn.laid} frustumCulled={false} renderOrder={1} />
    </>
  );
}

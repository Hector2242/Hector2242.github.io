import '../ui/quiet.ts';
import { Canvas, type RootState } from '@react-three/fiber';
import { type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { readAsset, useAsset } from '../asset.ts';
import { type Grains, open } from './grains.ts';
import { type Controls, type Room, Scene, VIEW_ANGLE } from './Scene.tsx';
import { THINGS, fileOf } from './things.ts';

interface SwarmProps {
  /** The empty element the object should fill. */
  room: RefObject<HTMLElement | null>;
  /** The text beside it, which grains in the air keep clear of. */
  words: RefObject<HTMLElement | null>;
  /** Whether a picture of it is there already, because loading took long. Then it starts out whole. */
  whole: () => boolean;
  /** False while the opening is off screen. */
  seen: boolean;
  onReady: () => void;
  /** The visitor has moved through the object for the first time. */
  onMeet: () => void;
  onFail: () => void;
}

/** The opening: a chess piece made of thousands of grains. The pointer drags them along like sand, and they find their way back. */
export default function Swarm({ room, words, whole, seen, onReady, onMeet, onFail }: SwarmProps) {
  const box = useRef<HTMLDivElement>(null);
  const asset = useAsset();
  const root = useRef<RootState>(null);
  const [objects, setObjects] = useState<(Grains | undefined)[]>([]);
  const [space, setSpace] = useState<Room>();
  const [controls] = useState<Controls>(() => ({
    pointer: { x: 0, y: 0, here: false }, met: false, blast: { x: 0, y: 0, ago: 99 }, breath: 99, breaths: 0, lean: { x: 0, y: 0 }, scroll: 0, gone: 0, shown: 0,
  }));

  // The first object loads right away, and any others after it.
  const addresses = useRef(THINGS.map((thing) => asset(fileOf(thing))));
  useEffect(() => {
    let gone = false;
    const fetchOne = async (i: number) => {
      const grains = await open(await readAsset(fileOf(THINGS[i]), addresses.current[i]), THINGS[i]);
      if (!gone) setObjects((before) => Object.assign([...before], { [i]: grains }));
    };
    fetchOne(0)
      .then(() => { for (let i = 1; i < THINGS.length; i++) fetchOne(i).catch(console.error); })
      .catch(() => { if (!gone) onFail(); });
    return () => { gone = true; };
  }, [onFail]);

  // Measure the room again whenever the window changes shape.
  useEffect(() => {
    const [opening, empty] = [box.current!, room.current!];
    const observer = new ResizeObserver(() => {
      const outer = opening.getBoundingClientRect();
      const inner = empty.getBoundingClientRect();
      if (!outer.width || !inner.height) return;
      const [left, top] = [(outer.left + outer.right) / 2, (outer.top + outer.bottom) / 2];
      const text = [...words.current!.querySelectorAll('h1 span, p, a')].map((one) => one.getBoundingClientRect());
      setSpace({
        words: [words.current!.getBoundingClientRect().left - left, top - Math.max(...text.map((one) => one.bottom)), Math.max(...text.map((one) => one.right)) - left, top - words.current!.getBoundingClientRect().top],
        x: (inner.left + inner.right) / 2 - left, y: top - (inner.top + inner.bottom) / 2,
        width: inner.width, height: inner.height,
      });
    });
    observer.observe(opening);
    observer.observe(empty);
    observer.observe(words.current!);
    return () => observer.disconnect();
  }, [room, words]);

  // Scrolling past the opening lets the wind take everything.
  useEffect(() => {
    const opening = box.current!;
    const onScroll = () => {
      const { top, height } = opening.getBoundingClientRect();
      const before = controls.gone;
      controls.gone = Math.min(Math.max(-top, 0), height);
      // It's all gone after a quarter of the opening, or where that's sooner, once half of the object would be under the menu.
      const { bottom } = room.current!.getBoundingClientRect();
      controls.scroll = Math.min(Math.max((controls.gone - 4) / Math.min(height * 0.25, (bottom - top) * 0.45), 0), 1);
      // The hint goes when there's nothing left to touch.
      room.current!.toggleAttribute('data-leaving', controls.scroll > 0.2);
      if (controls.gone !== before) root.current?.invalidate();
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [controls, room]);

  const spot = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, top, width, height } = box.current!.getBoundingClientRect();
    const [x, y] = [clientX - left - width / 2, height / 2 - (clientY - top)];
    const view = objects[controls.shown]?.view;
    const scale = view && space ? Math.min(space.width / view.width, space.height / view.height) : 0;
    const onObject = !!view && !!space && Math.abs(x - space.x) < (view.width * scale) / 2 && Math.abs(y - space.y) < (view.height * scale) / 2;
    return { x, y, width, height, onObject };
  };
  const follow = (event: PointerEvent) => {
    const { x, y, width, height, onObject } = spot(event);
    box.current!.style.cursor = onObject ? 'pointer' : '';
    if (event.pointerType === 'mouse') Object.assign(controls.lean, { x: (x / width) * 2, y: (-y / height) * 2 });
    Object.assign(controls.pointer, { x, y, here: true });
    if (onObject && !controls.met) { controls.met = true; onMeet(); }
    root.current?.invalidate();
  };
  const leave = () => {
    controls.pointer.here = false;
    Object.assign(controls.lean, { x: 0, y: 0 });
    root.current?.invalidate();
  };
  const click = (event: MouseEvent) => {
    const { x, y, onObject } = spot(event);
    // Let one blast finish before the next.
    if (onObject && controls.blast.ago > 2.2) Object.assign(controls.blast, { x, y, ago: 0 });
    root.current?.invalidate();
  };

  return (
    <div className="swarm" ref={box} aria-hidden onPointerDown={follow} onPointerMove={follow} onPointerLeave={leave} onPointerCancel={leave} onClick={click}>
      {space && (
        <Canvas flat linear frameloop="demand" dpr={[1, 2]} camera={{ fov: VIEW_ANGLE }} gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={(state) => { root.current = state; state.gl.domElement.addEventListener('webglcontextlost', onFail); }}>
          <Scene objects={objects} room={space} controls={controls} seen={seen} whole={whole} onDraw={onReady} onFail={onFail} />
        </Canvas>
      )}
    </div>
  );
}

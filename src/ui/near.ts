import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';

/** Turns true once the element is within a screen of being visible, and stays true. */
export function useNear(target: RefObject<Element | null>, margin = '80%'): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: margin });
    observer.observe(target.current!);
    return () => observer.disconnect();
  }, [margin, near, target]);
  return near;
}

/** Whether enough of the element is on screen to be worth animating. */
export function useOnScreen(target: RefObject<Element | null>, share = 0.35): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting), { threshold: share });
    observer.observe(target.current!);
    return () => observer.disconnect();
  }, [share, target]);
  return on;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)');

/** True for people who asked their system for less motion. */
export const useCalm = () => useSyncExternalStore(
  (changed) => { calm().addEventListener('change', changed); return () => calm().removeEventListener('change', changed); },
  () => calm().matches,
  () => false,
);

/** False on the server and without WebGL 2, so 3D scenes can leave a still picture in place. */
let supported: boolean | undefined;
export function hasWebGL(): boolean {
  supported ??= !!document.createElement('canvas').getContext('webgl2');
  return supported;
}

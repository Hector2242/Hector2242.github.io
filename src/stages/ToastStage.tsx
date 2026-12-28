import { useCallback, useEffect, useRef, useState } from 'react';
import { useCalm, useNear, useOnScreen } from '../ui/near.ts';
import { FIRST, LOCKED, THEMES, type Theme, loadToast, mountToast } from './toast.ts';

/** The plugin's own pop-up. Pick a theme or unlock an achievement, and it plays. */
export function ToastStage() {
  const preview = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const near = useNear(preview);
  const seen = useOnScreen(preview, 0.4);
  const calm = useCalm();
  const [theme, setTheme] = useState<Theme>(FIRST);
  const [unlocked, setUnlocked] = useState(0);
  const run = useRef(0);
  const played = useRef(false);

  const show = useCallback(async (next: Theme, count: number) => {
    played.current = true;
    const mine = ++run.current;
    const markup = await loadToast(next, count);
    if (mine === run.current && host.current) mountToast(host.current, markup);
  }, []);

  // It plays once, as soon as some of it would show. After that, whenever something is picked.
  useEffect(() => { if (near) void loadToast(FIRST); }, [near]);
  useEffect(() => { if (near && (seen || calm) && !played.current) void show(FIRST, 0); }, [calm, near, seen, show]);

  const left = LOCKED.length - unlocked;
  const unlock = () => {
    const count = left ? unlocked + 1 : 0;
    setUnlocked(count);
    void show(theme, count);
  };

  return (
    <div className="stage unlocks">
      <div className="preview" ref={preview}>
        <div className="toast" ref={host} />
        <div className="unlock">
          <button className="play" type="button" onClick={unlock}>{left === 0 ? 'Start over' : left === 1 ? 'Unlock the last one' : 'Unlock an achievement'}</button>
          <p aria-live="polite">{unlocked > 0 && <span className="hidden">{LOCKED[unlocked - 1]}. </span>}{left === 0 ? 'That was the last one, so it’s platinum.' : `${left} left in this game`}</p>
        </div>
      </div>
      <div className="controls">
        <fieldset className="choice">
          <legend className="hidden">Pop-up theme</legend>
          {Object.entries(THEMES).map(([key, { name, back, edge }]) => (
            <label key={key}>
              <input type="radio" name="theme" checked={theme === key} onChange={() => { setTheme(key as Theme); void show(key as Theme, unlocked); }} />
              <span><i style={{ background: back, borderColor: edge }} aria-hidden />{name}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}

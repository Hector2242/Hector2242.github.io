import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useAsset } from '../../asset.ts';
import { hasWebGL, useCalm, useNear, useOnScreen } from '../../ui/near.ts';
import { SCALE } from '../../scale.ts';
import { Experiment, FREQUENCIES, HIGHEST, LOWEST, PEAKS, READINGS, SPOTS, STEP, csvBytes, filter, strongest } from './readings.ts';

const Plot = lazy(() => import('./Plot.tsx'));
const count = (n: number) => n.toLocaleString('en-US');
const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
const FILE = csvBytes();
const COLORS = `linear-gradient(90deg, ${SCALE.map((color) => `rgb(${color.join(' ')})`).join(', ')})`;
/** The biggest coil. */
const REST = PEAKS[4];
const SWEEP_MS = 3600;

/** The problem in small: draw one frequency without loading all of them. */
export function FieldViewer() {
  const stage = useRef<HTMLDivElement>(null);
  const asset = useAsset();
  const near = useNear(stage);
  const seen = useOnScreen(stage, 0.5);
  const calm = useCalm();
  const id = useId();
  const [frequency, setFrequency] = useState(REST);
  const [all, setAll] = useState(false);
  const touched = useRef(false);

  const live = near && hasWebGL();
  const still = <img src={asset('media/viewer.webp')} width={1379} height={774} alt="Three layers of colored cubes in a box. One round coil glows red, and the five coils around it are fainter." />;
  const table = useMemo(() => (live ? new Experiment().table() : undefined), [live]);
  // The filter really runs, over all million rows, whenever something changes.
  const { values, ms } = useMemo(() => {
    if (!table) return {};
    const from = performance.now();
    return { values: all ? strongest(table) : filter(table, frequency), ms: Math.max(Math.round(performance.now() - from), 1) };
  }, [all, frequency, table]);

  // Run through the frequencies once, so it's clear what the slider does.
  useEffect(() => {
    if (!seen || calm || !table || touched.current) return;
    const from = performance.now();
    let frame = requestAnimationFrame(function sweep(now) {
      if (touched.current) return;
      const t = Math.min((now - from) / SWEEP_MS, 1);
      setFrequency(Math.round((PEAKS[0] + (REST - PEAKS[0]) * t) / STEP) * STEP);
      if (t < 1) frame = requestAnimationFrame(sweep);
      else touched.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [calm, seen, table]);

  return (
    <div className="stage viewer" ref={stage}>
      {values
        ? <Suspense><Plot values={values} calm={calm} /></Suspense>
        : near && !live ? still : <noscript>{still}</noscript>}
      <div className="tally">
        <p className="kind">Simulated board with six coils</p>
        <p aria-live="polite">
          <strong>{megabytes(all ? FILE : csvBytes(frequency, frequency))}</strong>
          <span>{all ? 'would be sent, the whole file' : `would be sent, out of ${megabytes(FILE)}`}</span>
        </p>
        <span className="meter" aria-hidden><i style={{ scale: `${all ? 1 : 1 / FREQUENCIES} 1` }} /></span>
        <p className="request"><code>GET /readings{all ? '' : `?frequency=${frequency}`}</code> <span>{all ? count(READINGS) : `${count(SPOTS)} of ${count(READINGS)}`} rows{ms && !all ? `, filtered by your browser in ${ms} ms` : ''}</span></p>
      </div>
      <p className="legend" aria-hidden><span>A cube is one reading, at one of three heights</span><span>Weak <i style={{ background: COLORS }} /> Strong</span></p>
      <div className="controls">
        <fieldset className="choice">
          <legend className="hidden">What to load</legend>
          <label><input type="radio" name={id} checked={!all} onChange={() => { touched.current = true; setAll(false); }} /><span>One frequency</span></label>
          <label><input type="radio" name={id} checked={all} onChange={() => { touched.current = true; setAll(true); }} /><span>Everything</span></label>
        </fieldset>
        <label className="dial" data-off={all || undefined}>
          <span>{frequency} Hz</span>
          <input type="range" min={LOWEST} max={HIGHEST} step={STEP} value={frequency} disabled={all} aria-label="Frequency"
            aria-valuetext={`${frequency} hertz`} onChange={(event) => { touched.current = true; setFrequency(Number(event.target.value)); }} />
        </label>
      </div>
    </div>
  );
}

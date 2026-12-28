import { useState } from 'react';
import { LISTING, type Score, ruleSays, score } from './listing.ts';

const STARTS = LISTING.filter(({ starts }) => starts).length;
const [rule, network] = [score(LISTING, (i) => ruleSays(LISTING, i)), score(LISTING, (i) => LISTING[i].network > 0.5)];
const alarms = (n: number) => (n === 0 ? 'no false alarms' : n === 1 ? '1 false alarm' : `${n} false alarms`);
const tally = ({ found, falseAlarms }: Score) => `${found} of ${STARTS}, ${alarms(falseAlarms)}`;

/** The rule and the paper's best model on all eight Lua programs. Table V: how many starts they find, and how many of their picks are right. */
export const WHOLE = [
  { name: 'One-line rule', finds: 0.913, right: 0.417 },
  { name: 'Our network', finds: 0.905, right: 0.964 },
];
const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/** Mark the lines where a function starts, then compare with the rule, the network and the truth. */
export function ListingStage() {
  const [picks, setPicks] = useState<ReadonlySet<number>>(new Set());
  const [checked, setChecked] = useState(false);

  const toggle = (i: number) => {
    if (checked) return;
    const next = new Set(picks);
    if (!next.delete(i)) next.add(i);
    setPicks(next);
  };
  const verdict = (i: number) => {
    if (!checked) return;
    if (LISTING[i].starts) return `${LISTING[i].starts}, network ${Math.round(LISTING[i].network * 100)}%`;
    if (ruleSays(LISTING, i)) return 'The rule is wrong: a jump lands here';
    return picks.has(i) ? 'Not a start' : undefined;
  };

  const yours = score(LISTING, (i) => picks.has(i));

  return (
    <div className="stage listing">
      <div className="task">
        <p className="ask">Three functions start here. Can you find them?</p>
        <p>This is part of the Lua interpreter, as the processor sees it. Pick the lines where you think a function begins.</p>
        <button type="button" className="play" onClick={() => (checked ? (setPicks(new Set()), setChecked(false)) : setChecked(true))}>
          {checked ? 'Start over' : picks.size ? 'Check my picks' : 'Show me'}
        </button>
        <p aria-live="polite" className={checked && picks.size ? 'found' : undefined}>
          {checked
            ? picks.size ? `You found ${yours.found} of ${STARTS}, with ${alarms(yours.falseAlarms)}.` : 'The three starts are marked.'
            : picks.size ? `${picks.size} marked` : 'Hint: “ret” ends a function, and “nop” only fills a gap.'}
        </p>
      </div>
      <ol data-checked={checked || undefined}>
        {LISTING.map(({ address, name, operands, starts }, i) => {
          const note = verdict(i);
          return (
            <li key={address}>
              <button type="button" aria-pressed={picks.has(i)} aria-disabled={checked || undefined} onClick={() => toggle(i)} data-start={(checked && !!starts) || undefined}>
                <span>{address.toString(16)}</span><b>{name}</b><span>{operands}</span>
                {note && <em>{note}</em>}
              </button>
            </li>
          );
        })}
      </ol>
      {checked && (
        <div className="tallies">
          <dl>
            {picks.size > 0 && <div><dt>You</dt><dd>{tally(yours)}</dd></div>}
            <div><dt>Network</dt><dd>{tally(network)}</dd></div>
            <div><dt>One-line rule</dt><dd>{tally(rule)}. It says a function starts after a return or padding</dd></div>
          </dl>
          <p>Both miss luaE_warning. It comes right after a jump, with no gap before it, so nothing gives it away.</p>
          <p>The percentages are the network’s own output.</p>
        </div>
      )}
      {checked && (
        <div className="whole">
          <table>
            <caption>On eight whole programs, from the paper</caption>
            <thead><tr><td /><th scope="col">Starts found</th><th scope="col">Picks that are right</th></tr></thead>
            <tbody>{WHOLE.map(({ name, finds, right }) => <tr key={name}><th scope="row">{name}</th><td>{percent(finds)}</td><td>{percent(right)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

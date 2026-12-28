/**
 * How the doe in Commit Grove picks her next move, with the scores from
 * choose_grazer() in the game's mind.gd. Needs run from 0 to 1.
 */
export interface Needs {
  hunger: number;
  thirst: number;
  fatigue: number;
  curiosity: number;
}

/** The middle of the range that every animal starts in. */
export const RESTED: Needs = { hunger: 0.62, thirst: 0.32, fatigue: 0.22, curiosity: 0.45 };

export const OPTIONS = {
  graze: { name: 'Graze', formula: '0.34 + 0.95 × hunger', score: (n: Needs) => 0.34 + 0.95 * n.hunger, does: 'She grazes.' },
  drink: { name: 'Drink', formula: '1.25 × thirst', score: (n: Needs) => 1.25 * n.thirst, does: 'She walks down to the water.' },
  rest: { name: 'Lie down', formula: '1.15 × fatigue', score: (n: Needs) => 1.15 * n.fatigue, does: 'She lies down.' },
  travel: { name: 'Move on', formula: '0.10 + 0.72 × curiosity', score: (n: Needs) => 0.1 + 0.72 * n.curiosity, does: 'She walks to the next pasture.' },
  // The game rolls this one, and here it stands in the middle.
  greet: { name: 'Greet her fawn', formula: 'between 0.30 and 0.55', score: () => 0.425, does: 'She nuzzles her fawn.' },
};
export type Option = keyof typeof OPTIONS;

/** What cuts in before anything is scored, the most urgent first. */
export const INTERRUPTIONS = {
  wolf: { name: 'A wolf comes within 8 meters', does: 'She runs, and the herd bolts after her.' },
  storm: { name: 'A storm breaks', does: 'She heads for cover.' },
  strays: { name: 'Her fawn strays', does: 'She goes to fetch her fawn.' },
};
export type Interruption = keyof typeof INTERRUPTIONS;

export function choose(needs: Needs, happening: Interruption[] = []): Option | Interruption {
  const urgent = (Object.keys(INTERRUPTIONS) as Interruption[]).find((key) => happening.includes(key));
  return urgent ?? (Object.keys(OPTIONS) as Option[]).reduce((best, key) => (OPTIONS[key].score(needs) > OPTIONS[best].score(needs) ? key : best));
}

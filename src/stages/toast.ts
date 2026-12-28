/** The plugin's own pop-up, prerendered from its React source, one file per theme. */
const FILES = import.meta.glob<string>('./toasts/*.html', { query: '?raw', import: 'default' });

/** Name and two colors of each theme, for the swatch in the list. */
export const THEMES = {
  'pixel-night': { name: 'Pixel Night', back: '#28306b', edge: '#c4c9d1' },
  'pixel-sakura': { name: 'Cherry Blossom', back: '#ffd6e4', edge: '#e0457b' },
  'pixel-day': { name: 'Pixel Day', back: '#84c1ef', edge: '#ecca2f' },
  'pixel-halloween': { name: 'Halloween', back: '#2e2a55', edge: '#b8a5e6' },
  gold: { name: 'Gold', back: '#44330a', edge: '#ffd700' },
  midnight: { name: 'Midnight', back: '#0d0221', edge: '#cc00ff' },
};
export type Theme = keyof typeof THEMES;
/** The one that shows first. */
export const FIRST: Theme = 'pixel-night';

/** Pictures for the achievements, 24 pixels wide: a cherry tree at sunset, berries, a summit in winter, and stars. */
const PICTURES = [
  '<path fill="#6a1530" d="M0 0h24v24H0z"/><path fill="#a63a4e" d="M0 11h24v6H0z"/><path fill="#fdb366" d="M3 6h5v1h1v4H2V7h1z"/><path fill="#3a1420" d="M14 11h2v3h1v5h-3v-5h-1v-2h1z"/><path fill="#f7a8c4" d="M10 6h2V4h7v2h2v5h-2v1h-3v-1h-3v1h-3v-1H9V8h1z"/><path fill="#ffd3e2" d="M12 5h4v1h-4zM17 7h3v1h-3zM11 8h3v1h-3z"/><path fill="#2e4a2c" d="M0 18h24v6H0z"/><path fill="#54793b" d="M0 18h24v1H0z"/>',
  '<path fill="#1f3a22" d="M0 0h24v24H0z"/><path fill="#3a6b33" d="M5 5h14v2h2v12h-3v2H6v-2H3V7h2z"/><path fill="#5b9348" d="M7 6h5v2H7zM14 7h4v2h-4zM5 11h3v2H5zM15 14h4v2h-4z"/><path fill="#c22a44" d="M8 9h4v1h1v3h-1v1H8v-1H7v-3h1zM14 10h3v1h1v2h-1v1h-3v-1h-1v-2h1zM10 15h4v1h1v2h-1v1h-4v-1H9v-2h1z"/><path fill="#ff9fae" d="M8 10h2v1H8zM14 11h1v1h-1zM10 16h2v1h-2z"/>',
  '<path fill="#7db4dc" d="M0 0h24v24H0z"/><path fill="#ffe59a" d="M17 3h3v1h1v3h-1v1h-3V7h-1V4h1z"/><path fill="#56678a" d="M11 5h2v2h2v3h2v3h2v3h2v3h2v5H1v-5h2v-3h2v-3h2v-3h2V7h2z"/><path fill="#fff" d="M11 5h2v2h2v3h1v2h-2v-1h-2v2h-2v-2H9v1H8v-2h1V7h2z"/><path fill="#364560" d="M0 20h5v-2h5v2h6v-1h5v1h3v4H0z"/>',
  '<path fill="#10142e" d="M0 0h24v24H0z"/><path fill="#1c2350" d="M0 14h24v10H0z"/><path fill="#5d6db3" d="M5 7h1v1h1v1h1v1h1v1h1v1h1v1h1v-1h1v-1h1v-1h1V9h1V8h1V7h1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v5h-1v-5h-1v-1H9v-1H8v-1H7V9H6V8H5z"/><path fill="#fff0ae" d="M4 5h1V4h1v1h1v1H6v1H5V6H4zM17 5h1V4h1v1h1v1h-1v1h-1V6h-1zM10 12h1v-1h2v1h1v2h-1v1h-2v-1h-1zM10 19h1v-1h1v1h1v1h-1v1h-1v-1h-1z"/><path fill="#fff" d="M2 11h1v1H2zM21 13h1v1h-1zM8 2h1v1H8zM14 3h1v1h-1zM5 20h1v1H5zM18 19h1v1h-1z"/>',
].map((picture) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">${picture}</svg>`)}`);

/** What the plugin shows when a picture can't load: Steam's achievement badge. */
export const BADGE = `<div class="ac-icon-fallback"><svg viewBox="6 6 31 48" aria-hidden="true"><path fill-rule="evenodd" d="M21.5 6L26 10.5H32.5V17L37 21.5L32.5 26V32.5H26L21.5 37L17 32.5H10.5V26L6 21.5L10.5 17V10.5H17ZM28.5 21.5A7 7 0 1 0 14.5 21.5A7 7 0 1 0 28.5 21.5ZM12 38H16L19.5 48H15.5ZM27 38H31L27.5 48H23.5ZM12 51H31L33 54H10Z"/></svg></div>`;

/** The three achievements that a made-up game still has locked. The last one finishes it, and the plugin turns that one platinum. */
export const LOCKED = ['Berry picker, bronze', 'Above the clouds, gold', 'Every last star, platinum'];

/** The pop-up of a theme with its own achievement, or with one of the three above: 1 for the first, 3 for the last. */
export async function loadToast(theme: Theme, unlocked = 0): Promise<string> {
  let markup = await FILES[`./toasts/${theme}.html`]();
  if (unlocked) {
    // They differ in a few places. The file lists where: from which character, how many to take out, and what to put in.
    const cuts = ((await import('./toasts/unlocks.json')).default as unknown as Record<Theme, [at: number, out: number, put: string][][]>)[theme][unlocked - 1];
    for (const [at, out, put] of cuts.toReversed()) markup = markup.slice(0, at) + put + markup.slice(at + out);
  }
  return markup.replace('__ICON__', PICTURES[unlocked]);
}

/** The pop-ups glow and twinkle for as long as they're there, so those endless parts rest while nobody can see them. */
const away = new WeakSet<Element>();
function rest(host: Element): void {
  for (const animation of host.shadowRoot!.getAnimations()) {
    if (animation.effect?.getComputedTiming().iterations !== Infinity) continue;
    if (away.has(host)) animation.pause(); else if (animation.playState === 'paused') animation.play();
  }
}
const watch = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) { away[isIntersecting ? 'delete' : 'add'](target); rest(target); }
});

/** Draws a toast in its own shadow root, so its styles and the page's stay apart. Starts its animation. */
export function mountToast(host: HTMLElement, markup: string, style = ''): ShadowRoot {
  const fresh = !host.shadowRoot;
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:host { display: grid; place-items: center; } .size { width: 292px; zoom: var(--zoom, 1); } ${style}</style><div class="size">${markup}</div>`;
  if (fresh) watch?.observe(host); else rest(host);
  return root;
}

import {
  type AnchorHTMLAttributes, type MouseEvent, type ReactNode,
  createContext, startTransition, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';

/**
 * A small router. On the web every page is its own folder with its own HTML
 * file, so links work before any script runs. The one-file build has nowhere to
 * put folders, so there the page name lives after the #.
 */
const ONE_FILE = import.meta.env.MODE === 'single';

interface Place {
  /** 'work/ink-runner', or '' for the home page. */
  path: string;
  /** Element to scroll to. */
  spot: string;
  /** Scroll position to go back to. */
  scroll?: number;
}

interface Router {
  path: string;
  go: (to: string) => void;
}

const Context = createContext<Router>({ path: '', go: () => {} });
export const useRouter = () => useContext(Context);

/** How to get from a page back to the top folder of the site. */
export const upFrom = (path: string) => (ONE_FILE ? '' : '../'.repeat(path ? path.split('/').length : 0));

/** Address of `to` ('work/ink-runner', '#contact' or '') as seen from the page at `from`. */
export function addressOf(to: string, from: string): string {
  const [path, spot] = to.split('#');
  if (ONE_FILE) return path || !spot ? `#/${path}` : `#${spot}`;
  const folder = path ? `${path}/` : '';
  return `${upFrom(from) || './'}${folder}${spot ? `#${spot}` : ''}`;
}

function read(root: string): Place {
  if (ONE_FILE) {
    const after = location.hash.slice(1);
    return after.startsWith('/') ? { path: after.slice(1), spot: '' } : { path: '', spot: after };
  }
  return { path: location.href.slice(root.length).replace(/[?#].*$/, '').replace(/(index\.html|\/)$/, ''), spot: location.hash.slice(1) };
}

/** Some previews show the page in a locked-down frame that refuses history changes. The site still works there. */
function keep(change: () => void): void {
  try { change(); } catch { /* No back button, then. */ }
}

export function RouterProvider({ start, children }: { start: string; children: ReactNode }) {
  const [place, setPlace] = useState<Place>(() => (ONE_FILE ? read('') : { path: start, spot: '' }));
  const root = useRef('');
  const first = useRef(true);
  const timer = useRef(0);

  // Each step in the browser's history remembers its own scroll position. The
  // browser would restore it too early, while the old page is still showing.
  useEffect(() => {
    if (!ONE_FILE) root.current = new URL(upFrom(start) || './', location.href).href;
    history.scrollRestoration = 'manual';
    if (history.state?.scroll) scrollTo({ top: history.state.scroll, behavior: 'instant' });
    const back = (event: PopStateEvent) => {
      clearTimeout(timer.current);
      startTransition(() => setPlace({ ...read(root.current), scroll: event.state?.scroll }));
    };
    const remember = () => {
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => keep(() => history.replaceState({ scroll: scrollY }, '')), 120);
    };
    addEventListener('popstate', back);
    addEventListener('scroll', remember, { passive: true });
    return () => { removeEventListener('popstate', back); removeEventListener('scroll', remember); };
  }, [start]);

  const go = useCallback((to: string) => {
    const [path, spot = ''] = to.split('#');
    clearTimeout(timer.current);
    keep(() => {
      history.replaceState({ scroll: scrollY }, '');
      history.pushState(null, '', addressOf(to, place.path));
    });
    startTransition(() => setPlace({ path, spot }));
  }, [place.path]);

  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (place.scroll !== undefined) scrollTo({ top: place.scroll, behavior: 'instant' });
    else if (place.spot) document.getElementById(place.spot)?.scrollIntoView();
    else scrollTo({ top: 0, behavior: 'instant' });
  }, [place]);

  const router = useMemo(() => ({ path: place.path, go }), [place.path, go]);
  return <Context value={router}>{children}</Context>;
}

type LinkProps = { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;

/** A link to another page of this site, or to a spot on the home page. */
export function Link({ to, onClick, ...rest }: LinkProps) {
  const { path, go } = useRouter();
  const click = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(to);
  };
  return <a href={addressOf(to, path)} onClick={click} {...rest} />;
}

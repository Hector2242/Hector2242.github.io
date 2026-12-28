import { useEffect, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { RESUME } from '../links.ts';
import { Link, useRouter } from '../router.tsx';

const PLACES = [['About', '#about'], ['Experience', '#experience'], ['Work', '#work'], ['Research', '#research'], ['Contact', '#contact']];

export function Nav() {
  const { path } = useRouter();
  const asset = useAsset();
  const mark = useRef<HTMLSpanElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [over, setOver] = useState(path === '');

  // The bar turns to glass once the page starts moving under it.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    observer.observe(mark.current!);
    return () => observer.disconnect();
  }, []);

  // Over the dark opening it's dark glass, and light glass after that.
  useEffect(() => {
    const opening = document.querySelector('.opening');
    if (!opening) { setOver(false); return; }
    const observer = new IntersectionObserver(([entry]) => setOver(entry.isIntersecting), { rootMargin: '-52px 0px 0px' });
    observer.observe(opening);
    return () => observer.disconnect();
  }, [path]);

  return (
    <>
      <span className="top" ref={mark} aria-hidden />
      <header className="bar" data-scrolled={scrolled || undefined} data-over={over || undefined}>
        <Link to="" className="brand">Hector Mendez-Garcia</Link>
        <nav aria-label="Main">
          {PLACES.map(([name, to]) => <Link key={to} to={to}>{name}</Link>)}
          <a className="resume" href={asset(RESUME)}>Résumé</a>
        </nav>
      </header>
    </>
  );
}

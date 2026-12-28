import { type CSSProperties, type ComponentType, Fragment, type ReactNode, ViewTransition } from 'react';
import { Link } from '../router.tsx';
import { PROJECTS } from '../work.tsx';

interface Props {
  slug: string;
  /** The problem in one or two sentences. */
  lead: ReactNode;
  links?: ReactNode;
  /** The same live piece as on the home page, so the two pages connect. */
  stage?: ComponentType;
  children: ReactNode;
}

/** The frame every project page shares. */
export function Case({ slug, lead, links, stage: Stage, children }: Props) {
  const i = PROJECTS.findIndex((project) => project.slug === slug);
  const { name, where, role, tools } = PROJECTS[i];
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  return (
    <main id="main" className="case">
      <header>
        <h1>{name}</h1>
        <p className="lead">{lead}</p>
        <dl className="facts">
          <div><dt>Project</dt><dd>{where}</dd></div>
          <div><dt>My role</dt><dd>{role}</dd></div>
          <div><dt>Built with</dt><dd>{tools}</dd></div>
          {links && <div><dt>Links</dt><dd>{links}</dd></div>}
        </dl>
      </header>
      {Stage && <ViewTransition name={`stage-${slug}`}><div className="frame wide"><Stage /></div></ViewTransition>}
      <div className="body">{children}</div>
      <nav className="next" aria-label="More projects">
        <Link to="#work">All projects</Link>
        <Link to={`work/${next.slug}`}><span>Next</span>{next.name}</Link>
      </nav>
    </main>
  );
}

/** One part of the story. On wide screens `side` sits next to the text, and `below` runs under it to the right edge. */
export function Part({ title, side, below, children }: { title: string; side?: ReactNode; below?: ReactNode; children: ReactNode }) {
  return (
    <section className={side ? 'part' : 'part plain'}>
      <h2>{title}</h2>
      <div className="text">{children}</div>
      {side && <div className="side">{side}</div>}
      {below && <div className="below">{below}</div>}
    </section>
  );
}

/** Where code may break on a phone, apart from its spaces: after a bracket, a dot and the like, and only in something too long for one line. */
const pieces = (line: string) => line.split(/(?<=\s)(?=\S)/)
  .flatMap((word) => (word.trimEnd().length > 22 ? word.split(/(?<=[([{,./=:])(?=\S)/) : word))
  .flatMap((part) => (part.trimEnd().length > 22 ? part.split(/(?<=_)(?=\S)/) : part));

/** A few lines of the project's own code. Each line knows how far it's indented, so the rest of a long one lines up below it. */
export function Code({ children, from }: { children: string; from: ReactNode }) {
  const indent = (line: string) => line.length - line.trimStart().length;
  return (
    <figure className="figure code">
      <pre tabIndex={0}><code>{children.split('\n').map((line, i) => (
        <span key={i} style={indent(line) ? { '--indent': indent(line) } as CSSProperties : undefined}>
          <i>{line.slice(0, indent(line))}</i>{pieces(line.trimStart()).map((piece, n) => <Fragment key={n}>{n > 0 && <wbr />}{piece}</Fragment>)}{'\n'}
        </span>
      ))}</code></pre>
      <figcaption>{from}</figcaption>
    </figure>
  );
}

export function Figure({ children, caption }: { children: ReactNode; caption: ReactNode }) {
  return <figure className="figure">{children}<figcaption>{caption}</figcaption></figure>;
}

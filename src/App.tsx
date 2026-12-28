import { type ComponentType, type MouseEvent, ViewTransition, useEffect, useRef } from 'react';
import { Home } from './pages/Home.tsx';
import { NotFound } from './pages/NotFound.tsx';
import { AchievementCustomizerPage } from './pages/work/AchievementCustomizerPage.tsx';
import { CommitGrovePage } from './pages/work/CommitGrovePage.tsx';
import { FieldViewerPage } from './pages/work/FieldViewerPage.tsx';
import { FtirPage } from './pages/work/FtirPage.tsx';
import { FunctionStartsPage } from './pages/work/FunctionStartsPage.tsx';
import { InkRunnerPage } from './pages/work/InkRunnerPage.tsx';
import { ParachutePage } from './pages/work/ParachutePage.tsx';
import { PermitTestingPage } from './pages/work/PermitTestingPage.tsx';
import { SafetyMonitorsPage } from './pages/work/SafetyMonitorsPage.tsx';
import { RouterProvider, useRouter } from './router.tsx';
import { Contact } from './ui/Contact.tsx';
import { Nav } from './ui/Nav.tsx';
import { projectAt } from './work.tsx';

const PAGES: Record<string, ComponentType> = {
  '': Home,
  'work/field-viewer': FieldViewerPage,
  'work/achievement-customizer': AchievementCustomizerPage,
  'work/commit-grove': CommitGrovePage,
  'work/function-starts': FunctionStartsPage,
  'work/ftir': FtirPage,
  'work/ink-runner': InkRunnerPage,
  'work/permit-testing': PermitTestingPage,
  'work/safety-monitors': SafetyMonitorsPage,
  'work/parachute': ParachutePage,
};
export const PATHS = Object.keys(PAGES);

/** Title and description for a page. Also written into its HTML file at build time. */
export function headOf(path: string): { title: string; description: string } {
  const project = projectAt(path);
  if (project) return { title: `${project.name}, by Hector Mendez-Garcia`, description: project.description };
  if (path === '') return { title: 'Hector Mendez-Garcia, software engineer', description: 'Software engineer in Boise, Idaho. C# data APIs at Idaho National Laboratory, and a Steam Deck plugin with over 3,000 downloads, covered by PC Gamer.' };
  return { title: 'Nothing here', description: '' };
}

/** Moves the keyboard past the menu without adding a step to the browser's history. */
function skip(event: MouseEvent) {
  event.preventDefault();
  const main = document.getElementById('main')!;
  main.tabIndex = -1;
  main.focus();
}

function Site() {
  const { path } = useRouter();
  const Page = PAGES[path] ?? NotFound;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    document.title = headOf(path).title;
    // Tell screen readers and keyboards that the page changed.
    const heading = document.querySelector<HTMLElement>('main h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }, [path]);

  return (
    <>
      <a className="skip" href="#main" onClick={skip}>Skip to content</a>
      <Nav />
      <ViewTransition key={path}><Page /></ViewTransition>
      <Contact />
    </>
  );
}

export function App({ path }: { path: string }) {
  return <RouterProvider start={path}><Site /></RouterProvider>;
}

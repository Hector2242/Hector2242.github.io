import { Link } from '../router.tsx';

export function NotFound() {
  return (
    <main id="main" className="case">
      <header>
        <h1>Nothing here</h1>
        <p className="lead">This page moved, or the link has a typo in it. <Link to="">Everything starts on the home page.</Link></p>
      </header>
    </main>
  );
}

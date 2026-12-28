import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App, PATHS, headOf } from './App.tsx';
import { EMAIL, GITHUB, LINKEDIN } from './links.ts';

export { PATHS, headOf };

/** Who this is, in the form search engines read. */
export const PERSON = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Hector Mendez-Garcia',
  jobTitle: 'Software engineer',
  email: `mailto:${EMAIL}`,
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Boise State University' },
  knowsLanguage: ['en', 'es'],
  sameAs: [GITHUB, LINKEDIN],
};

/** The HTML of one page, for the build. */
export const render = (path: string) => renderToString(<StrictMode><App path={path} /></StrictMode>);

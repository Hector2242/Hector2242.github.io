import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styles/base.css';
import './styles/home.css';
import './styles/stages.css';
import './styles/case.css';

const root = document.getElementById('root')!;
const app = <StrictMode><App path={root.dataset.path ?? ''} /></StrictMode>;
// The published pages arrive already rendered. The dev server and the one-file build start empty.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
document.documentElement.dataset.ready = '';

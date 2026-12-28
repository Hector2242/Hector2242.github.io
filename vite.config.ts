import react from '@vitejs/plugin-react';
import { type Plugin, defineConfig } from 'vite';

/** The build writes one HTML file per page. The dev server has only one, so it fills in the page name. */
const pageName: Plugin = {
  name: 'page-name',
  apply: 'serve',
  transformIndexHtml: (html, { originalUrl = '/' }) =>
    html.replace('data-path=""', `data-path="${originalUrl.replace(/[?#].*$/, '').replace(/^\/|\/$/g, '')}"`),
};

// Relative addresses let the built site run from any folder, including a GitHub Pages project page.
export default defineConfig({
  base: './',
  plugins: [react(), pageName],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    // three.js alone is about this big. It loads after the text, and only where there's something 3D.
    chunkSizeWarningLimit: 1000,
  },
});

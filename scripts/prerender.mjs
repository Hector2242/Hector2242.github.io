/**
 * Writes one HTML file per page, already rendered, so the site can be read and
 * linked to before any script runs. Usage: npm run build
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'vite';

/** Full address of the site, for link previews. The deploy workflow passes it in. */
const SITE = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/?$/, '/') : undefined;
const MISSING = '404';

await build();
await build({ logLevel: 'warn', build: { ssr: 'src/server.tsx', outDir: 'build', copyPublicDir: false } });
const { PATHS, PERSON, headOf, render } = await import('../build/server.js');
const template = await readFile('dist/index.html', 'utf8');
/** The opening needs these at once. Without the hints, each would only be found after the one before it had loaded. */
const early = [
  '<link rel="preload" href="./media/objects/knight.gz" as="fetch" crossorigin fetchpriority="low" media="(prefers-reduced-motion: no-preference)" />',
  ...(await readdir('dist/assets')).filter((file) => /^(Swarm|react-three-fiber)[^/]*\.js$/.test(file))
    .map((file) => `<link rel="modulepreload" href="./assets/${file}" crossorigin fetchpriority="low" media="(prefers-reduced-motion: no-preference)" />`),
];
const escape = (text) => text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

for (const path of [...PATHS, MISSING]) {
  const missing = path === MISSING;
  const { title, description } = headOf(path);
  // GitHub Pages shows 404.html at any address, so its links can't be relative.
  const up = missing ? SITE ?? '/' : '../'.repeat(path ? path.split('/').length : 0) || './';
  const tags = [
    missing ? '<meta name="robots" content="noindex" />' : `<meta name="description" content="${escape(description)}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    '<meta property="og:type" content="website" />',
    SITE && `<meta property="og:url" content="${SITE}${path && !missing ? `${path}/` : ''}" />`,
    SITE && `<meta property="og:image" content="${SITE}media/card.jpg" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    SITE && !missing && `<link rel="canonical" href="${SITE}${path ? `${path}/` : ''}" />`,
    ...(path === '' ? early : []),
    path === '' && `<script type="application/ld+json">${JSON.stringify(PERSON)}</script>`,
  ].filter(Boolean).join('\n    ');
  let page = render(path);
  if (missing) page = page.replaceAll(/(href|src)="\.\//g, `$1="${up}`);
  const html = template
    .replaceAll(/(href|src)="\.\//g, `$1="${up}`)
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('<!--head-->', () => tags)
    .replace('<div id="root" data-path=""></div>', () => `<div id="root" data-path="${path}">${page}</div>`);
  const file = missing ? 'dist/404.html' : `dist/${path ? `${path}/` : ''}index.html`;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}
if (SITE) {
  const pages = PATHS.map((path) => `<url><loc>${SITE}${path ? `${path}/` : ''}</loc></url>`).join('');
  await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages}</urlset>\n`);
}
await rm('build', { recursive: true });
console.log(`${PATHS.length} pages and 404.html written to dist`);

/**
 * Packs the whole site into one HTML file that opens from a double-click.
 * Usage: npm run single, which writes Hector-Portfolio-Single.html
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { build } from 'vite';

const OUTPUT = 'Hector-Portfolio-Single.html';
const TYPES = {
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4',
  '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.zip': 'application/zip', '.gz': 'application/gzip',
};
/** The first is only for link previews, and a file on disk has none. The film goes in as its small version. */
const SKIP = new Set(['media/card.jpg', 'media/commit-grove.mp4']);

const typeOf = (path) => TYPES[extname(path)] ?? 'application/octet-stream';
const base64 = async (path) => (await readFile(`public/${path}`)).toString('base64');
const dataUrl = async (path) => `data:${typeOf(path)};base64,${await base64(path)}`;

const { output } = await build({
  mode: 'single',
  logLevel: 'warn',
  build: { write: false, copyPublicDir: false, rolldownOptions: { output: { codeSplitting: false } } },
});
const only = (extension) => {
  const files = output.filter(({ fileName }) => fileName.endsWith(extension));
  if (files.length !== 1) throw new Error(`Expected one ${extension} file, found ${files.length}`);
  return String(files[0].code ?? files[0].source);
};

let css = only('.css');
for (const [address, font] of css.matchAll(/url\([^)]*?(fonts\/[\w-]+\.woff2)[^)]*\)/g)) css = css.replaceAll(address, `url(${await dataUrl(font)})`);
// Drawings that the styles use, like the grains at the end of a heading's rule.
for (const { fileName, source } of output.filter(({ fileName }) => fileName.endsWith('.svg'))) {
  const [name] = fileName.split('/').slice(-1);
  css = css.replaceAll(new RegExp(`url\\(["']?[^)"']*${name.replaceAll('.', '\\.')}["']?\\)`, 'g'), () => `url(data:image/svg+xml;base64,${Buffer.from(source).toString('base64')})`);
}

const files = {};
for (const folder of ['media', 'files']) {
  for (const entry of (await readdir(`public/${folder}`, { recursive: true, withFileTypes: true }))) {
    const path = `${entry.parentPath.replaceAll('\\', '/').replace('public/', '')}/${entry.name}`;
    if (entry.isFile() && !SKIP.has(path)) files[path] = [typeOf(path), await base64(path)];
  }
}
// Each file is stored once and unpacked the first time it's needed.
const unpack = `
const files = ${JSON.stringify(files)};
const addresses = {};
const bytes = (path) => {
  if (!files[path]) throw new Error('Not packed: ' + path);
  const text = files[path][1];
  return Uint8Array.fromBase64?.(text) ?? Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
};
const address = (path) => (addresses[path] ??= URL.createObjectURL(new Blob([bytes(path)], { type: files[path]?.[0] })));
globalThis.packed = { address, bytes };`;

const icon = await dataUrl('icon.svg');
const html = only('.html')
  .replace(/<link rel="(?:stylesheet|preload|modulepreload)"[^>]*>\s*/g, '')
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="${icon}" />`)
  .replace(/<script type="module"[^>]*><\/script>\s*/, '')
  .replace('<!--head-->', '')
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `<script>{${unpack}}</script>\n<script type="module">${only('.js').replaceAll('</script', '<\\/script')}</script>\n</body>`);

const left = html.replace(/<script>[\s\S]*?<\/script>/, '').match(/(?:src|href|url\()["'(=]*(?:\.{0,2}\/)+(?:media|files|fonts|assets)\//g);
const missed = [...(left ?? []), ...(css.match(/url\((?!["']?(?:data:|#))[^)]*\)/g) ?? [])];
if (missed.length) throw new Error(`Still points outside the file: ${missed.join(', ')}`);
await writeFile(OUTPUT, html);
console.log(`${OUTPUT}, ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB`);

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATHS, headOf } from '../src/App.tsx';
import { addressOf, upFrom } from '../src/router.tsx';
import { render } from '../src/server.tsx';
import { PROJECTS } from '../src/work.tsx';

const html = Object.fromEntries(PATHS.map((path) => [path, render(path)]));
const matches = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]);
const words = (text: string) => text.replace(/<(svg|style|script|pre)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');

describe('addresses', () => {
  it('climb out of the page they start from', () => {
    expect(upFrom('work/ftir')).toBe('../../');
    expect(addressOf('work/ftir', '')).toBe('./work/ftir/');
    expect(addressOf('#contact', 'work/ftir')).toBe('../../#contact');
    expect(addressOf('', '')).toBe('./');
  });
});

describe.each(PATHS)('page "%s"', (path) => {
  const page = html[path];

  it('links only to pages, sections and files that exist', () => {
    const here = new URL(`https://site.test/${path ? `${path}/` : ''}`);
    for (const link of matches(page, /(?:href|src|srcSet|poster)="([^"]+)"/gi)) {
      const url = new URL(link.replaceAll('&amp;', '&'), here);
      if (url.origin !== here.origin) { expect(url.protocol).toMatch(/^(https|mailto):$/); continue; }
      const target = url.pathname.slice(1);
      const isPage = PATHS.includes(target.replace(/\/$/, ''));
      expect(isPage || existsSync(`public/${target}`), link).toBe(true);
      if (isPage && url.hash) expect(html[target.replace(/\/$/, '')], link).toContain(`id="${url.hash.slice(1)}"`);
    }
  });

  it('has one main heading, a title and a description', () => {
    expect(matches(page, /(<h1)/g)).toHaveLength(1);
    const { title, description } = headOf(path);
    expect(title.length).toBeLessThan(65);
    expect(description.length).toBeGreaterThan(50);
    expect(description.length).toBeLessThan(180);
  });

  it('describes its pictures and reserves room for them', () => {
    for (const image of matches(page, /(<img[^>]*>)/g)) {
      expect(image).toMatch(/ alt="/);
      expect(image).toMatch(/ width="\d+"/);
    }
  });

  it('keeps to the house style', () => {
    expect(words(page)).not.toMatch(/[—→·]| - |(^|\s)0\d\s/);
    expect(words(page)).not.toMatch(/\w'\w/);
  });
});

describe('the project list', () => {
  it('has a page for every project', () => {
    for (const { slug } of PROJECTS) expect(PATHS).toContain(`work/${slug}`);
  });
  it('credits the chess set and the sites behind the look', () => {
    for (const text of [html[''], readFileSync('README.md', 'utf8')]) {
      expect(text).toContain('A Beautiful Game');
      expect(text).toContain('creativecommons.org/licenses/by/4.0');
      expect(text).toContain('igloo.inc');
      expect(text).toContain('github.com/ruucm/shadergradient');
    }
    expect(readFileSync('README.md', 'utf8')).toContain('react-three-fiber');
  });
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sitemapXml, SITEMAP_PATHS } from '../scripts/share/sitemap.mjs';
import { SITE_URL } from '../src/js/config.js';

test('sitemap: the app and its static pages, absolute, under the site', () => {
  const xml = sitemapXml('https://royc4515.github.io/leet-for-berger/');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ['https://royc4515.github.io/leet-for-berger/', 'https://royc4515.github.io/leet-for-berger/accessibility.html', 'https://royc4515.github.io/leet-for-berger/privacy.html']);
  assert.equal(sitemapXml('https://royc4515.github.io/leet-for-berger'), xml, 'a missing trailing slash would drop the project folder');
});

test('sitemap: every listed page ships, and the deployed site URL is the one it uses', () => {
  for (const p of SITEMAP_PATHS) assert.ok(existsSync(new URL(`../${p || 'index.html'}`, import.meta.url)), p);
  const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  for (const p of SITEMAP_PATHS.filter(Boolean)) assert.match(workflow, new RegExp(`cp [^\\n]*${p.replace('.', '\\.')}`), `${p} is deployed`);
  assert.ok(sitemapXml(SITE_URL).includes(`<loc>${SITE_URL}</loc>`));
});

test('sitemap: escapes, dedupes and refuses what is not a page', () => {
  const xml = sitemapXml('https://example.com/a/', ['x.html?a=1&b=2', 'x.html?a=1&b=2']);
  assert.equal([...xml.matchAll(/<url>/g)].length, 1);
  assert.match(xml, /x\.html\?a=1&amp;b=2/);
  assert.throws(() => sitemapXml('https://example.com/', ['#/map']), /not a page path/);
  assert.throws(() => sitemapXml('https://example.com/', ['/abs.html']), /not a page path/);
  assert.throws(() => sitemapXml('ftp://example.com/'), /not a web address/);
});

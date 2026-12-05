import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guidePageHtml, guidePagePaths, writeGuidePages } from '../scripts/share/guide-pages.mjs';
import { GUIDED_TOPICS, guideProblems } from '../src/js/data/guides.js';
import { TOPICS } from '../src/js/data/taxonomy.js';
import catalog from '../src/js/problems/catalog.js';

// ci-deps: src/js/data/guides/*.json
const ROOT = new URL('../', import.meta.url).pathname;
const read = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
const PATH = read('src/js/data/essential-path.json');
const SITE = 'https://example.org/lfb/';
const titleOf = (id) => catalog.find((e) => e.id === id)?.title ?? id;
const page = (topic, lang) => guidePageHtml({ guide: read(`src/js/data/guides/${topic}.json`), topic, path: PATH, titleOf, lang, siteUrl: SITE });

test('guide pages: two per guided topic, English and Hebrew', () => {
  assert.deepEqual(guidePagePaths(['sql']), ['learn/sql.html', 'learn/sql.he.html']);
  assert.equal(guidePagePaths().length, GUIDED_TOPICS.length * 2);
});

test('a guide page is a full document in its language, linked to its twin', () => {
  const en = page('arrays-hashing', 'en');
  const he = page('arrays-hashing', 'he');
  assert.match(en, /<html lang="en" dir="ltr" data-lang-fixed>/);
  assert.match(he, /<html lang="he" dir="rtl" data-lang-fixed>/);
  for (const html of [en, he]) {
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/example\.org\/lfb\/learn\/arrays-hashing\.html" \/>/);
    assert.match(html, /<link rel="alternate" hreflang="he" href="https:\/\/example\.org\/lfb\/learn\/arrays-hashing\.he\.html" \/>/);
    assert.equal([...html.matchAll(/<h1>/g)].length, 1);
    assert.match(html, /href="\.\.\/#\/learn\/arrays-hashing"/, 'sends the reader into the app');
    assert.doesNotMatch(html, /[–—]/, 'no em or en dashes');
    assert.doesNotMatch(html.replace(/<pre[\s\S]*?<\/pre>/g, ''), /`/, 'every backtick became a code span');
  }
  assert.match(en, /<link rel="canonical" href="https:\/\/example\.org\/lfb\/learn\/arrays-hashing\.html" \/>/);
  assert.match(he, /<link rel="canonical" href="https:\/\/example\.org\/lfb\/learn\/arrays-hashing\.he\.html" \/>/);
  assert.match(he, /<bdi dir="ltr">/, 'Hebrew isolates its code and English runs');
  assert.doesNotMatch(en, /<bdi/);
});

test('a guide page holds every pattern with both code languages, and the path problems in order', () => {
  const topic = TOPICS.find((t) => t.id === 'arrays-hashing');
  const html = page('arrays-hashing', 'en');
  for (const c of topic.concepts) assert.match(html, new RegExp(`<h3 id="p-${c}">`), c);
  assert.equal([...html.matchAll(/class="guide-code-label">JavaScript</g)].length, topic.concepts.length);
  assert.equal([...html.matchAll(/class="guide-code-label">Python</g)].length, topic.concepts.length);
  const ids = [...html.matchAll(/href="\.\.\/#\/problem\/([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, guideProblems(PATH, 'arrays-hashing').map((p) => p.id));
  assert.ok(ids.every((id) => html.includes(`>${titleOf(id)}<`)), 'problems by title');
  // Code is escaped, never markup: a snippet's `<` and `&&` arrive as text.
  assert.doesNotMatch(html.match(/<pre[\s\S]*?<\/pre>/g).join(''), /<(?!\/?(pre|code)\b)[a-z]/i);
});

test('writeGuidePages writes every page', () => {
  const out = mkdtempSync(join(tmpdir(), 'guides-'));
  try {
    const written = writeGuidePages({ root: ROOT, out, siteUrl: SITE, catalog });
    assert.deepEqual(written, guidePagePaths());
    assert.equal(readdirSync(join(out, 'learn')).length, written.length);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the deploy builds the guide pages into the sitemap', () => {
  const build = readFileSync(join(ROOT, 'scripts/share/build-share-pages.mjs'), 'utf8');
  assert.match(build, /writeGuidePages\(/);
  assert.match(build, /sitemapXml\(SITE, \[\.\.\.SITEMAP_PATHS, \.\.\.guides\]\)/);
  assert.match(readFileSync(join(ROOT, '.github/workflows/pages.yml'), 'utf8'), /node scripts\/share\/build-share-pages\.mjs --out=_site/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ABOUT_COPY,
  ABOUT_SECTIONS,
  aboutContent,
  aboutStatusCopy,
  buildAboutMetrics,
  emSegments,
  heroProgressLine,
} from '../src/js/data/about.js';
import { AUTHOR_NAME } from '../src/js/data/credit.js';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const COUNTS = Object.freeze({ problems: 230, topics: 26, companies: 193, path: 131 });
const KNOWN_PLACEHOLDERS = new Set(['problems', 'topics', 'companies', 'path', 'solved']);
// The verdict reads as it does in the exam room, which stays English on the Hebrew site (docs/I18N.md),
// and product names (a code theme, the site itself) are the same in both languages.
const SAME_IN_BOTH = new Set(['hero.widget.verdict', 'history.eggs.cards.0.title', 'history.eggs.cards.1.title', 'principles.comparison.oursLabel']);

/** Every `{ en, he }` leaf of the copy tree, with its dotted path. */
function leaves(node, path = '') {
  if (node && typeof node === 'object' && 'en' in node && 'he' in node) return [{ path, en: node.en, he: node.he }];
  if (Array.isArray(node)) return node.flatMap((child, i) => leaves(child, `${path}.${i}`));
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  return [];
}

/** Every string in a resolved tree. */
function strings(node) {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(strings);
  if (node && typeof node === 'object') return Object.values(node).flatMap(strings);
  return [];
}

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const emCount = (text) => (text.match(/\*\*/g) || []).length;

function isDeepFrozen(node) {
  if (!node || typeof node !== 'object') return true;
  return Object.isFrozen(node) && Object.values(node).every(isDeepFrozen);
}

test('every copy leaf has non-empty English and Hebrew', () => {
  const all = leaves(ABOUT_COPY);
  assert.ok(all.length > 100, `expected the full page copy, found ${all.length} leaves`);
  for (const { path, en, he } of all) {
    assert.equal(typeof en, 'string', `${path}: en`);
    assert.equal(typeof he, 'string', `${path}: he`);
    assert.ok(en.trim() && he.trim(), `${path}: empty text`);
  }
});

test('Hebrew is written in Hebrew, not copied from English', () => {
  for (const { path, en, he } of leaves(ABOUT_COPY)) {
    if (SAME_IN_BOTH.has(path)) {
      assert.equal(he, en, `${path}: expected the same text in both languages`);
      continue;
    }
    assert.match(he, /[֐-׿]/, `${path}: Hebrew text has no Hebrew letters`);
  }
});

test('both languages carry the same placeholders, all of them known', () => {
  for (const { path, en, he } of leaves(ABOUT_COPY)) {
    assert.deepEqual(placeholders(he), placeholders(en), `${path}: placeholders differ`);
    for (const name of placeholders(en)) assert.ok(KNOWN_PLACEHOLDERS.has(name), `${path}: unknown {${name}}`);
  }
});

test('highlighted phrases are balanced and match across languages', () => {
  for (const { path, en, he } of leaves(ABOUT_COPY)) {
    assert.equal(emCount(en) % 2, 0, `${path}: unbalanced ** in en`);
    assert.equal(emCount(he) % 2, 0, `${path}: unbalanced ** in he`);
    assert.equal(emCount(he), emCount(en), `${path}: a different number of highlights`);
  }
});

test('no em dashes and no exclamation marks anywhere in the copy', () => {
  for (const { path, en, he } of leaves(ABOUT_COPY)) {
    assert.doesNotMatch(en + he, /\u2014/, `${path}: em dash`);
    assert.doesNotMatch(en + he, /!/, `${path}: exclamation mark`);
  }
});

test('no em dashes or exclamation marks in plain values either (names, fact values, hrefs)', () => {
  for (const lang of ['en', 'he']) {
    const all = [...strings(aboutContent(lang, COUNTS)), ...['plain', 'corporate'].flatMap((m) => buildAboutMetrics(COUNTS, m, lang).flatMap((f) => [f.value, f.label]))];
    for (const text of all) assert.doesNotMatch(text, /[\u2014!]/, `${lang}: "${text.slice(0, 40)}"`);
  }
});

test('the copy tree and the section list are frozen', () => {
  assert.ok(isDeepFrozen(ABOUT_COPY));
  assert.ok(Object.isFrozen(ABOUT_SECTIONS));
});

test('the page has its 7 sections, in order, each with copy', () => {
  assert.deepEqual([...ABOUT_SECTIONS], ['hero', 'facts', 'story', 'principles', 'backing', 'history', 'builder']);
  for (const id of ABOUT_SECTIONS) assert.ok(ABOUT_COPY[id], `missing section ${id}`);
});

test('each list holds the number of items the design has room for', () => {
  const c = aboutContent('en', COUNTS);
  assert.equal(c.story.origin.paragraphs.length, 3);
  assert.equal(c.story.vision.paragraphs.length, 2);
  assert.equal(c.principles.beliefs.length, 4);
  for (const b of c.principles.beliefs) {
    for (const mode of ['plain', 'corporate']) assert.ok(b[mode].title && b[mode].body, `belief ${mode}`);
  }
  assert.equal(c.principles.comparison.rows.length, 4);
  assert.equal(c.backing.investors.tiles.length, 6);
  assert.equal(c.backing.hood.rows.length, 4);
  assert.equal(c.history.timeline.stops.length, 5);
  assert.equal(c.history.eggs.cards.length, 4);
  assert.equal(c.builder.closing.length, 4);
  assert.ok(c.principles.toggleLabel, 'the satire toggle needs an accessible name');
  assert.ok(c.builder.newTab, 'the external closing link says it opens a new tab');
});

test('aboutContent leaves the Fast Facts to buildAboutMetrics, so the view has one way to draw them', () => {
  assert.equal(aboutContent('en', COUNTS).facts, undefined);
  assert.equal(aboutContent('en', COUNTS).hero.progress, undefined);
});

test('the external-link note matches the one the footer credit uses', () => {
  assert.equal(aboutContent('en', COUNTS).builder.newTab, 'opens in a new tab');
  assert.equal(aboutContent('he', COUNTS).builder.newTab, 'נפתח בכרטיסייה חדשה');
});

test('aboutContent fills every count in both languages', () => {
  for (const lang of ['en', 'he']) {
    const all = strings(aboutContent(lang, COUNTS)).join('\n');
    assert.doesNotMatch(all, /\{\w+\}/, `${lang}: a placeholder was left unfilled`);
    assert.match(all, /230/);
    assert.match(all, /26/);
    assert.match(all, /193/);
    assert.match(all, /131/);
  }
});

test('aboutContent picks one language and falls back to English', () => {
  const en = aboutContent('en', COUNTS);
  const he = aboutContent('he', COUNTS);
  assert.equal(en.story.origin.heading, 'It started with Berger');
  assert.equal(he.story.origin.heading, 'הכל התחיל מברגר');
  assert.deepEqual(aboutContent('fr', COUNTS), en);
  assert.deepEqual(aboutContent(undefined, COUNTS), en);
});

test('aboutContent refuses a missing or invalid count, so no placeholder can reach the page', () => {
  for (const key of Object.keys(COUNTS)) {
    const { [key]: _gone, ...rest } = COUNTS;
    assert.throws(() => aboutContent('en', rest), new RegExp(key), `missing ${key}`);
  }
  assert.throws(() => aboutContent('en', { ...COUNTS, problems: -1 }), /problems/);
  assert.throws(() => aboutContent('en', { ...COUNTS, topics: 2.5 }), /topics/);
  assert.throws(() => aboutContent('en', { ...COUNTS, companies: '193' }), /companies/);
  assert.throws(() => aboutContent('en'), /problems/);
});

test('the builder card names the author exactly as the credit does', () => {
  assert.equal(aboutContent('en', COUNTS).builder.name, AUTHOR_NAME);
  assert.equal(aboutContent('he', COUNTS).builder.name, AUTHOR_NAME);
});

test('closing rows link inside the site, except the repository', () => {
  const rows = aboutContent('en', COUNTS).builder.closing;
  assert.deepEqual(rows.map((r) => r.href), ['#/map', '#/companies', '#/daily', 'https://github.com/Royc4515/leet-for-berger']);
  assert.deepEqual(rows.map((r) => Boolean(r.external)), [false, false, false, true]);
  for (const r of rows) assert.ok(r.prompt && r.label);
});

test('buildAboutMetrics gives 6 facts per mode and language', () => {
  for (const lang of ['en', 'he']) {
    for (const mode of ['plain', 'corporate']) {
      const facts = buildAboutMetrics(COUNTS, mode, lang);
      assert.equal(facts.length, 6, `${lang} ${mode}`);
      for (const f of facts) assert.ok(typeof f.value === 'string' && f.value && f.label, `${lang} ${mode}`);
      assert.ok(Object.isFrozen(facts) && facts.every(Object.isFrozen));
    }
  }
});

test('the plain facts carry the live counts; the corporate ones the satire', () => {
  const plain = buildAboutMetrics(COUNTS, 'plain', 'en');
  assert.deepEqual(plain.map((f) => f.value), ['230', '8', '15', '26', '193', '$0']);
  assert.equal(plain[5].label, 'Subscription and infra cost');
  const corporate = buildAboutMetrics(COUNTS, 'corporate', 'en');
  assert.deepEqual(corporate.map((f) => f.value), ['1', '$0', '0', '360°', '100%', '0']);
  assert.deepEqual(buildAboutMetrics(COUNTS, 'synergy', 'en'), plain, 'an unknown mode reads as plain');
  assert.equal(buildAboutMetrics(COUNTS, 'plain', 'he')[5].label, 'עלות מנוי ותשתית');
});

test('buildAboutMetrics refuses a missing or invalid count for the plain facts', () => {
  for (const key of ['problems', 'topics', 'companies']) {
    for (const bad of [undefined, null, -1, Number.NaN, 2.5, '193']) {
      assert.throws(() => buildAboutMetrics({ ...COUNTS, [key]: bad }, 'plain', 'en'), new RegExp(key), `${key} = ${String(bad)}`);
    }
  }
  assert.throws(() => buildAboutMetrics(undefined, 'plain', 'en'), /problems/);
  // Inherited names are not counts: a prototype key must not pass as a value
  assert.throws(() => buildAboutMetrics(Object.create({ problems: 1, topics: 1, companies: 1 }), 'plain', 'en'), /problems/);
});

test('the corporate facts need no counts', () => {
  assert.equal(buildAboutMetrics(undefined, 'corporate', 'en').length, 6);
});

test('every investor tile names its logo, and every logo file ships in src/brand', () => {
  const tiles = aboutContent('en', COUNTS).backing.investors.tiles;
  for (const tile of tiles) {
    assert.ok(Array.isArray(tile.marks) && tile.marks.length >= 1, `${tile.name}: no logo`);
    for (const src of tile.marks) {
      assert.match(src, /\/src\/brand\/(marks|companies)\/[a-z-]+\.(svg|webp)$/, `${tile.name}: ${src}`);
      assert.ok(existsSync(fileURLToPath(src)), `${tile.name}: missing file ${src}`);
    }
  }
  // two products on one tile, two logos
  assert.equal(tiles.find((t) => t.name.startsWith('Claude Code')).marks.length, 2);
});

test('the logos carry a trademark note, worded like the companies page', () => {
  const { trademark } = aboutContent('en', COUNTS).backing.investors;
  assert.match(trademark, /trademarks of their owners/);
  assert.match(trademark, /No affiliation or endorsement\./);
  assert.match(aboutContent('he', COUNTS).backing.investors.trademark, /סימנים מסחריים של בעליהם/);
});

test('aboutStatusCopy gives the loading and error lines without any counts, in both languages', () => {
  const en = aboutStatusCopy('en');
  const he = aboutStatusCopy('he');
  for (const key of ['loading', 'errorTitle', 'errorBody', 'retry', 'back', 'scrollCue']) {
    assert.ok(en[key] && he[key], key);
    assert.match(he[key], /[\u0590-\u05FF]/, `${key}: Hebrew`);
  }
  assert.match(en.loading, /\.\.\.$/, 'English loading text ends in ...');
  assert.match(he.loading, /…$/, 'Hebrew loading text ends in …');
  assert.deepEqual(aboutStatusCopy('fr'), en);
  assert.ok(Object.isFrozen(en));
});

test('heroProgressLine has a line for 0, 1 and many hexes', () => {
  assert.equal(heroProgressLine(0, 'en'), 'Solve a problem to light your first hex.');
  assert.equal(heroProgressLine(1, 'en'), 'You have already lit 1 hex on the map.');
  assert.equal(heroProgressLine(12, 'en'), 'You have already lit 12 hexes on the map.');
  assert.equal(heroProgressLine(0, 'he'), 'פתרון ראשון ידליק את המשושה הראשון על המפה.');
  assert.equal(heroProgressLine(1, 'he'), 'משושה 1 כבר דולק על המפה שלך.');
  assert.equal(heroProgressLine(12, 'he'), '12 משושים כבר דולקים על המפה שלך.');
});

test('heroProgressLine treats a missing or broken count as none', () => {
  for (const bad of [undefined, null, -3, Number.NaN, 'many']) {
    assert.equal(heroProgressLine(bad, 'en'), heroProgressLine(0, 'en'), String(bad));
  }
  assert.equal(heroProgressLine(2.7, 'en'), heroProgressLine(2, 'en'));
});

test('emSegments splits highlighted phrases into text segments', () => {
  assert.deepEqual(emSegments('a **b** c'), [
    { text: 'a ', em: false },
    { text: 'b', em: true },
    { text: ' c', em: false },
  ]);
  assert.deepEqual(emSegments('**all**'), [{ text: 'all', em: true }]);
  assert.deepEqual(emSegments('plain'), [{ text: 'plain', em: false }]);
  assert.deepEqual(emSegments(''), []);
  assert.throws(() => emSegments('a **b c'), /unbalanced/);
  for (const bad of [null, undefined, 42]) assert.throws(() => emSegments(bad), TypeError, String(bad));
});

test('the hero title splits into a lead line and a quieter second line', () => {
  for (const lang of ['en', 'he']) {
    const segs = emSegments(aboutContent(lang, COUNTS).hero.title);
    assert.deepEqual(segs.map((s) => s.em), [false, true], lang);
    assert.ok(segs[0].text.trim() && segs[1].text.trim(), lang);
  }
});

test('every story paragraph has at least one highlight and splits cleanly', () => {
  for (const lang of ['en', 'he']) {
    const { origin, vision } = aboutContent(lang, COUNTS).story;
    for (const p of [...origin.paragraphs, ...vision.paragraphs]) {
      const segs = emSegments(p);
      assert.ok(segs.some((s) => s.em), `${lang}: no highlight in "${p.slice(0, 40)}"`);
      assert.equal(segs.map((s) => s.text).join(''), p.replace(/\*\*/g, ''));
    }
  }
});

test('the About page is reachable: its route, the shared footer, the privacy footer and the palette', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.match(read('src/js/main.js'), /\[\/\^#\\\/about\$\/, async \(\) => \{ const m = await import\('\.\/ui\/views\/about\.js'\)/, 'lazy #/about route');
  assert.match(read('src/js/ui/footer.js'), /h\('a', \{ href: '#\/about'[^}]*\}, tp\('About', 'אודות'\)\)/, 'shared footer link');
  assert.match(read('privacy.html'), /<nav class="site-links-nav"[^>]*>[\s\S]*?<a href="\.\/#\/about">About<\/a>[\s\S]*?<\/nav>/, 'privacy footer link');
  assert.match(read('src/js/ui/palette.js'), /\{ kind: 'page', id: 'about', label: tr\('About', 'אודות'\), href: '#\/about'/, 'palette entry');
});

test('the page never claims there is no analytics: visits are counted anonymously (privacy.html)', () => {
  // The visit counter was added after this copy was written, and the claim stayed up, wrong, for weeks.
  const privacy = readFileSync(fileURLToPath(new URL('../privacy.html', import.meta.url)), 'utf8');
  assert.match(privacy, /<h2>Visit counts<\/h2>/);
  for (const lang of ['en', 'he']) {
    const copy = JSON.stringify(aboutContent(lang, COUNTS));
    assert.doesNotMatch(copy, /no analytics|nothing here tracks|no tracking(?! cookies)|אין אנליטיקס|לא עוקב/i, lang);
  }
});

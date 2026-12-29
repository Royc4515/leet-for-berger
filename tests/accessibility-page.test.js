import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The accessibility statement (docs/GAP_PLAN.md part 1): a static page in English and Hebrew,
// reachable from every footer and the palette, and shipped by the deploy.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('accessibility.html');

test('accessibility.html follows the site language: no fixed language, both copies, each marked', () => {
  assert.doesNotMatch(html, /data-lang-fixed/, 'lang-boot.js decides the language and mounts the switch');
  assert.ok(html.indexOf('src/js/lang-boot.js') < html.indexOf('src/css/app.css'), 'the language is set before the first paint');
  const en = [...html.matchAll(/data-copy="en"/g)].length;
  const he = [...html.matchAll(/data-copy="he"/g)].length;
  assert.ok(en > 10, `${en} English blocks`);
  assert.equal(en, he, 'every English block has a Hebrew twin');
  // A screen reader on the English site reads Hebrew words correctly only if they say so.
  for (const m of html.matchAll(/<(\w+)([^>]*)data-copy="he"([^>]*)>/g)) assert.match(m[2] + m[3], /lang="he"/, m[0]);
  assert.doesNotMatch(html, /—/, 'no em dashes');
});

test('accessibility.html says what it covers, its limits and how to reach us, in both languages', () => {
  const [enPart, hePart] = [html.match(/<div data-copy="en">([\s\S]*?)<\/div>\n\s*<div data-copy="he"/)?.[1], html.match(/<div data-copy="he" lang="he">([\s\S]*?)<\/div>\n\s*<!--/)?.[1]];
  assert.ok(enPart && hePart, 'both statement blocks');
  for (const [part, words] of [
    [enPart, ['<h1>Accessibility</h1>', 'WCAG', '5568', 'Known limits', 'Ctrl+M', 'LeetForBerger@gmail.com']],
    [hePart, ['<h1>נגישות</h1>', 'WCAG', '5568', 'מגבלות ידועות', 'Ctrl+M', 'LeetForBerger@gmail.com']],
  ]) {
    for (const w of words) assert.ok(part.includes(w), w);
    assert.equal([...part.matchAll(/<h1>/g)].length, 1, 'one heading per language');
  }
  assert.match(html, /<title>Accessibility - Leet-For-Berger<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+" \/>/);
});

test('the statement is reachable: shared footer, privacy footer, palette, deploy', () => {
  assert.match(read('src/js/ui/footer.js'), /href: 'accessibility\.html'/, 'shared footer');
  assert.match(read('privacy.html'), /<nav class="site-links-nav"[^>]*>[\s\S]*?<a href="accessibility\.html">Accessibility<\/a>[\s\S]*?<\/nav>/, 'privacy footer');
  assert.match(read('src/js/ui/palette.js'), /id: 'accessibility'[^\n]*location\.assign\('accessibility\.html'\)/, 'palette (a static page, not a hash route)');
  assert.match(read('.github/workflows/pages.yml'), /cp [^\n]*accessibility\.html[^\n]*_site\//, 'deployed');
  // The footer link sits before Privacy Policy: the e2e credit tab order starts from the privacy link.
  const footer = read('src/js/ui/footer.js');
  assert.ok(footer.indexOf("'accessibility.html'") < footer.indexOf("'privacy.html'"));
});

// The guest home (src/js/data/guest-home.js, docs/archive/SITEWIDE_LOOK_PLAN.md D7): who sees it, its copy
// in both languages, the 15-case preview, and an entrance that ends within 1.2 s by the real tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUEST_COPY, guestCopy, isNewVisitor, judgeCells, entranceMs, ENTRANCE_BUDGET_MS, VISIBLE_CASES, HIDDEN_CASES } from '../src/js/data/guest-home.js';

const CSS = readFileSync(new URL('../src/css/app.css', import.meta.url), 'utf8');
const token = (name) => {
  const m = CSS.match(new RegExp(`--${name}:\\s*(\\d+)ms`));
  assert.ok(m, `token --${name}`);
  return Number(m[1]);
};

test('only a visitor with no submits, solves or opened problems is new', () => {
  assert.equal(isNewVisitor({ submissions: 0, solved: 0, touched: 0 }), true);
  assert.equal(isNewVisitor({ submissions: 1, solved: 0, touched: 0 }), false);
  assert.equal(isNewVisitor({ submissions: 0, solved: 1, touched: 0 }), false);
  assert.equal(isNewVisitor({ submissions: 0, solved: 0, touched: 1 }), false, 'a problem opened and run counts as a return');
});

test('the preview is the 15-case run: 5 visible first, then 10 hidden', () => {
  const cells = judgeCells();
  assert.equal(VISIBLE_CASES + HIDDEN_CASES, 15);
  assert.equal(cells.length, 15);
  assert.deepEqual(
    cells.map((c) => c.kind),
    [...Array(5).fill('visible'), ...Array(10).fill('hidden')],
  );
  assert.deepEqual(
    cells.map((c) => c.index),
    [...Array(15).keys()],
  );
});

test('both languages carry every line, with no em dash and no exclamation mark', () => {
  assert.deepEqual(Object.keys(GUEST_COPY.he).sort(), Object.keys(GUEST_COPY.en).sort());
  for (const lang of ['en', 'he']) {
    for (const [key, line] of Object.entries(GUEST_COPY[lang])) {
      assert.ok(line.trim(), `${lang}.${key} is empty`);
      assert.ok(!line.includes('\u2014'), `${lang}.${key} has an em dash`);
      assert.ok(!line.includes('!'), `${lang}.${key} has an exclamation mark`);
    }
  }
  assert.equal(guestCopy('he'), GUEST_COPY.he);
  assert.equal(guestCopy('en'), GUEST_COPY.en);
  assert.equal(guestCopy('fr'), GUEST_COPY.en, 'any other language falls back to English');
});

test('the entrance ends within 1.2 s with the tokens app.css uses, in both languages', () => {
  const t = { fast: token('t-fast'), base: token('t-base'), slow: token('t-slow'), stage: token('t-stage'), stagger: token('t-stagger') };
  for (const lang of ['en', 'he']) {
    const words = GUEST_COPY[lang].title.split(/\s+/).length;
    const ms = entranceMs({ words, cells: VISIBLE_CASES + HIDDEN_CASES, t });
    assert.ok(ms <= ENTRANCE_BUDGET_MS, `${lang}: ${ms} ms > ${ENTRANCE_BUDGET_MS} ms`);
  }
  assert.equal(entranceMs({ words: 0, cells: 0, t }), 0);
});

test('the CSS animates the guest entrance with transform and opacity only', () => {
  for (const name of ['guest-word-up', 'judge-cell-in']) {
    const m = CSS.match(new RegExp(`@keyframes ${name}\\s*\\{([\\s\\S]*?)\\n\\}`));
    assert.ok(m, `@keyframes ${name}`);
    const props = [...m[1].matchAll(/([a-z-]+)\s*:/g)].map((p) => p[1]);
    assert.ok(props.length, `${name} has properties`);
    for (const p of props) assert.ok(['transform', 'opacity'].includes(p), `${name} animates ${p}`);
  }
});

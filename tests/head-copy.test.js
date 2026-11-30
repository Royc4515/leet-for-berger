// Page head context lines (src/js/data/head-copy.js): both languages, at most one highlight and only
// on your position or next step (docs/DESIGN.md "Page head"), no em dashes, no exclamation marks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemsSub, pathSub, dailySub, companySub } from '../src/js/data/head-copy.js';
import { emCount, plainText } from '../src/js/data/em-text.js';

const LANGS = ['en', 'he'];
const clean = (s) => {
  assert.equal(typeof s, 'string');
  assert.ok(emCount(s) <= 1, `more than one highlight: ${s}`);
  assert.doesNotMatch(s, /—/, 'em dash');
  assert.doesNotMatch(s, /!/, 'exclamation mark');
  assert.doesNotMatch(s, /undefined|null|NaN/, s);
};

test('problems: the next path problem is the highlight; none before the path loads', () => {
  for (const lang of LANGS) {
    const withNext = problemsSub({ available: 225, nextTitle: 'Ticket Queue', lang });
    clean(withNext);
    assert.equal(emCount(withNext), 1);
    assert.match(plainText(withNext), /Ticket Queue/);
    assert.match(withNext, /225/);
    const without = problemsSub({ available: 225, nextTitle: null, lang });
    clean(without);
    assert.equal(emCount(without), 0);
  }
  assert.match(problemsSub({ available: 225, nextTitle: 'Ticket Queue', lang: 'en' }), /\*\*Next on your path: Ticket Queue\.\*\*/);
  assert.match(problemsSub({ available: 1, nextTitle: null, lang: 'he' }), /בעיה אחת/);
});

test('path: you are in a tier is the highlight; a finished path has none', () => {
  for (const lang of LANGS) {
    const s = pathSub({ tierNumber: 1, tierTitle: 'Vocabulary', complete: false, lang });
    clean(s);
    assert.equal(emCount(s), 1);
    assert.match(plainText(s), /1/);
    const done = pathSub({ tierNumber: null, tierTitle: null, complete: true, lang });
    clean(done);
    assert.equal(emCount(done), 0);
  }
  assert.match(pathSub({ tierNumber: 2, tierTitle: 'Patterns', complete: false, lang: 'en' }), /\*\*You are in tier 2, Patterns\.\*\*/);
});

test('daily: a streak at risk today is the highlight, nothing otherwise', () => {
  for (const lang of LANGS) {
    const risk = dailySub({ streak: 4, solvedToday: false, restToday: false, lang });
    clean(risk);
    assert.equal(emCount(risk), 1);
    assert.match(plainText(risk), /4/);
    for (const calm of [{ streak: 4, solvedToday: true, restToday: false }, { streak: 0, solvedToday: false, restToday: false }, { streak: 4, solvedToday: false, restToday: true }]) {
      const s = dailySub({ ...calm, lang });
      clean(s);
      assert.equal(emCount(s), 0, JSON.stringify(calm));
    }
  }
  assert.match(dailySub({ streak: 1, solvedToday: false, restToday: false, lang: 'en' }), /1-day streak/);
  assert.match(dailySub({ streak: 1, solvedToday: false, restToday: false, lang: 'he' }), /יום אחד/);
});

test('company: its most asked unsolved problem is the highlight; none when all are solved', () => {
  for (const lang of LANGS) {
    const s = companySub({ total: 54, onSite: 40, top: 50, solved: 3, nextTitle: 'Pair Sum Target', lang });
    clean(s);
    assert.equal(emCount(s), 1);
    assert.match(plainText(s), /Pair Sum Target/);
    assert.match(s, /54/);
    const all = companySub({ total: 54, onSite: 40, top: 50, solved: 40, nextTitle: null, lang });
    clean(all);
    assert.equal(emCount(all), 0);
  }
});

test('titles with markers cannot break the one-highlight rule', () => {
  assert.equal(emCount(problemsSub({ available: 5, nextTitle: 'A ** B', lang: 'en' })), 1);
});

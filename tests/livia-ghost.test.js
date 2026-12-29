import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIVIA_QUIPS, liviaQuip } from '../src/js/data/livia-quips.js';

test('liviaQuip: an on line for on, an off line for off, in the page language', () => {
  assert.ok(LIVIA_QUIPS.en.on.includes(liviaQuip(true, () => 0, '', 'en')));
  assert.ok(LIVIA_QUIPS.en.off.includes(liviaQuip(false, () => 0.99, '', 'en')));
  assert.ok(LIVIA_QUIPS.he.on.includes(liviaQuip(true, () => 0.5, '', 'he')));
  assert.ok(LIVIA_QUIPS.en.on.includes(liviaQuip(true, () => 0, '', 'fr')), 'an unknown language falls back to English');
});

test('liviaQuip never repeats the last line while it has another', () => {
  for (const lang of ['en', 'he']) {
    for (const on of [true, false]) {
      const lines = on ? LIVIA_QUIPS[lang].on : LIVIA_QUIPS[lang].off;
      if (lines.length < 2) continue;
      for (const last of lines) for (const r of [0, 0.3, 0.7, 0.999]) assert.notEqual(liviaQuip(on, () => r, last, lang), last);
    }
  }
});

test('Livia quips: same count per language, every line names the mode, no exclamation marks or em dashes', () => {
  for (const k of ['on', 'off']) {
    assert.equal(LIVIA_QUIPS.en[k].length, LIVIA_QUIPS.he[k].length);
    for (const line of [...LIVIA_QUIPS.en[k], ...LIVIA_QUIPS.he[k]]) {
      assert.match(line, /^Livia Ghost\b/);
      assert.doesNotMatch(line, /[!\u2014]/);
    }
  }
});

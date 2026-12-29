// The shared highlight markup (src/js/data/em-text.js): page heads and the About page draw
// `**...**` as one highlight, and a page head allows at most one (docs/DESIGN.md "Page head").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emSegments, plainText, emCount } from '../src/js/data/em-text.js';
import { emSegments as aboutEmSegments } from '../src/js/data/about.js';

test('emSegments splits on the markers and drops empty pieces', () => {
  assert.deepEqual(emSegments('Next up: **Ticket Queue**.'), [
    { text: 'Next up: ', em: false },
    { text: 'Ticket Queue', em: true },
    { text: '.', em: false },
  ]);
  assert.deepEqual(emSegments(''), []);
  assert.throws(() => emSegments('a ** b'), /unbalanced/);
  assert.throws(() => emSegments(undefined), TypeError);
});

test('the About page keeps the same function through its re-export', () => {
  assert.equal(aboutEmSegments, emSegments);
});

test('plainText strips the markers, emCount counts highlights', () => {
  assert.equal(plainText('**6 of 131** solved'), '6 of 131 solved');
  assert.equal(plainText('הבאה בתור: **Ticket Queue**'), 'הבאה בתור: Ticket Queue');
  assert.equal(emCount('plain'), 0);
  assert.equal(emCount('**a** and **b**'), 2);
});

test('highlightText() refuses a second highlight and page-head.js draws text nodes only', () => {
  const src = readFileSync(new URL('../src/js/ui/page-head.js', import.meta.url), 'utf8');
  assert.match(src, /export function highlightText[\s\S]*?emCount\(text\) > 1/);
  assert.doesNotMatch(src, /\.innerHTML\s*=/);
});

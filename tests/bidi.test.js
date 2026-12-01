// Bidi segments for Hebrew text that quotes code and numbers (data/bidi.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { bidiSegments } from '../src/js/data/bidi.js';

const ltrRuns = (s) => bidiSegments(s).filter((x) => x.ltr).map((x) => x.text);

test('text with no Hebrew is one ltr segment', () => {
  assert.deepEqual(bidiSegments('-4 -1'), [{ text: '-4 -1', ltr: true }]);
  assert.deepEqual(bidiSegments('1 2 3'), [{ text: '1 2 3', ltr: true }]);
  assert.deepEqual(bidiSegments('names = new ArrayList<>()'), [{ text: 'names = new ArrayList<>()', ltr: true }]);
  assert.deepEqual(bidiSegments(''), []);
});

test('a Hebrew prefix hyphen stays Hebrew, a minus sign stays with its number', () => {
  assert.deepEqual(ltrRuns('ב-Java, -16 >> 2 הוא -4.'), ['Java', '-16 >> 2', '-4']);
  assert.deepEqual(ltrRuns('שזו מחלקה קטנה יותר מ-O(n^2)'), ['O(n^2)']);
});

test('sentence punctuation after a run stays with the Hebrew sentence', () => {
  assert.deepEqual(ltrRuns('O(n): הלולאה רצה פעם אחת'), ['O(n)']);
  assert.deepEqual(ltrRuns('היא זורקת ArrayIndexOutOfBoundsException, כי hi מתחיל ב-a.length'), ['ArrayIndexOutOfBoundsException', 'hi', 'a.length']);
});

test('daily quiz cases: code with statements stays one run, a clause colon splits', () => {
  assert.deepEqual(ltrRuns('הקוד String a = "x"; String b = a; a += "y"; רץ. מה b מחזיק עכשיו?'), ['String a = "x"; String b = a; a += "y"', 'b']);
  assert.deepEqual(ltrRuns('fake: repository בזיכרון'), ['fake', 'repository']);
  assert.deepEqual(ltrRuns('ראה [10, 20, 30] ו-{a: 1}'), ['[10, 20, 30]', '{a: 1}']);
  assert.deepEqual(bidiSegments('3 -4 1 -3'), [{ text: '3 -4 1 -3', ltr: true }]);
});

test('neutral-only runs are not isolated', () => {
  assert.deepEqual(ltrRuns('"שלום" (טקסט) - כן'), []);
});

test('segments always join back to the source, across the whole Hebrew bank', () => {
  const dir = new URL('../src/js/data/quiz/he/', import.meta.url);
  let checked = 0;
  for (const f of readdirSync(dir)) {
    for (const item of JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) {
      for (const s of [item.q, item.why, ...(item.options ?? []), ...(item.wrong ?? [])]) {
        if (typeof s !== 'string') continue;
        assert.equal(bidiSegments(s).map((x) => x.text).join(''), s);
        checked++;
      }
    }
  }
  assert.ok(checked > 1000);
});

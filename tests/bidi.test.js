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

test('an opening bracket before Hebrew words stays with the Hebrew', () => {
  assert.deepEqual(bidiSegments('מונה, index (איפה זה היה), רשימה'), [
    { text: 'מונה, ', ltr: false },
    { text: 'index', ltr: true },
    { text: ' (איפה זה היה), רשימה', ltr: false },
  ]);
  // A bracket closed inside the run is code, and stays.
  assert.deepEqual(bidiSegments('ב-O(n) זמן'), [
    { text: 'ב-', ltr: false },
    { text: 'O(n)', ltr: true },
    { text: ' זמן', ltr: false },
  ]);
});

test('a bracket a run does not close belongs to the Hebrew sentence', () => {
  const segs = bidiSegments('hash map (Map ב-JavaScript, dict ב-Python) ו-hash set');
  assert.deepEqual(
    segs.filter((s) => s.ltr).map((s) => s.text),
    ['hash map', 'Map', 'JavaScript', 'dict', 'Python', 'hash set'],
  );
  assert.equal(segs.map((s) => s.text).join(''), 'hash map (Map ב-JavaScript, dict ב-Python) ו-hash set');
  // Balanced brackets inside a run are code and stay in it.
  assert.deepEqual(bidiSegments('קוראים ל-f(a[0]) פעם אחת').filter((s) => s.ltr).map((s) => s.text), ['f(a[0])']);
});

test('the full stop that ends a Hebrew sentence stays with it when English starts the next', () => {
  const s = 'נסגרים בסדר הפוך. undo מבטל קודם, ...rest נשאר';
  const segs = bidiSegments(s);
  assert.deepEqual(segs.filter((x) => x.ltr).map((x) => x.text), ['undo', '...rest']);
  assert.equal(segs.map((x) => x.text).join(''), s);
});

test('a full stop after a closing bracket stays with the Hebrew sentence', () => {
  const s = 'מידע לילדים (עומק, טווח). post-order עובד';
  const segs = bidiSegments(s);
  assert.deepEqual(segs.filter((x) => x.ltr).map((x) => x.text), ['post-order']);
  assert.equal(segs.map((x) => x.text).join(''), s);
});

test('a quote mark that opens or closes a Hebrew quotation belongs to the sentence', () => {
  const a = 'כותבים: "dp[i] הוא הסכום" ואז';
  assert.deepEqual(bidiSegments(a).filter((x) => x.ltr).map((x) => x.text), ['dp[i]']);
  const b = 'כותבים invariant (\"ה-map מחזיק כל ערך ב-array\") ובודקים';
  assert.deepEqual(bidiSegments(b).filter((x) => x.ltr).map((x) => x.text), ['invariant', 'map', 'array']);
  // A quoted string inside code keeps both of its quotes.
  assert.deepEqual(bidiSegments('קוראים ל-f("a") פעם').filter((x) => x.ltr).map((x) => x.text), ['f("a")']);
  for (const s of [a, b]) assert.equal(bidiSegments(s).map((x) => x.text).join(''), s);
});

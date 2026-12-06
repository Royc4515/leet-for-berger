import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLLECTIONS, buildCollections, collectionSummary, summaryText, classicLabel } from '../src/js/data/collections.js';
import catalog from '../src/js/problems/catalog.js';

const rec = (slug, number, lists, extra = {}) => ({ slug, number, platform: 'leetcode', title: slug, url: `https://leetcode.com/problems/${slug}/`, contentId: null, lists, ...extra });

test('buildCollections: on the site, through an equivalent, as a close version, or missing by name', () => {
  const records = [
    rec('two-sum', 1, ['blind75'], { contentId: 'pair-sum-target' }),
    rec('two-sum-ii', 167, ['blind75']), // its family's canonical member is on the site
    rec('3sum', 15, ['blind75', 'neetcode150']),
    rec('clone-graph', 133, ['blind75']),
    rec('binary-gap', 868, [], { contentId: 'gap-length' }),
    rec('codility-binary-gap', null, ['codility-lessons'], { platform: 'codility', title: 'BinaryGap', url: null, equivalent: 'binary-gap' }),
  ];
  const families = [
    { members: [{ slug: 'two-sum' }, { slug: 'two-sum-ii' }] },
    { members: [{ slug: '3sum' }, { slug: '4sum' }] }, // no member on the site
  ];
  const c = buildCollections(records, families);

  assert.deepEqual(Object.keys(c), COLLECTIONS.map((x) => x.id));
  const blind = c.blind75;
  assert.equal(blind.total, 4);
  assert.deepEqual(blind.rows, [
    {
      id: 'pair-sum-target',
      classic: [
        { number: 1, title: 'two-sum', close: false },
        { number: 167, title: 'two-sum-ii', close: true },
      ],
    },
  ], 'two classic problems fold into the one row of the problem that covers them');
  assert.deepEqual(blind.missing.map((m) => m.number), [15, 133], 'missing in classic order, by name');
  assert.equal(blind.missing[0].url, 'https://leetcode.com/problems/3sum/');
  assert.deepEqual(collectionSummary(blind), { total: 4, here: 1, close: 1, missing: 2 });

  assert.deepEqual(c['codility-lessons'].rows, [{ id: 'gap-length', classic: [{ number: null, title: 'BinaryGap', close: false }] }], 'the same problem on another platform counts as here');
  assert.deepEqual(collectionSummary(c['top-interview-150']), { total: 0, here: 0, close: 0, missing: 0 }, 'an empty list is still a collection');
});

test('buildCollections: a planned problem is not on the site yet; a shipped sibling covers it as a close version', () => {
  const records = [
    rec('min-path-sum', 64, ['blind75'], { contentId: 'planned-one' }),
    rec('unique-paths', 62, ['blind75'], { contentId: 'shipped-one' }),
    rec('lone', 70, ['blind75'], { contentId: 'planned-two' }),
  ];
  const families = [{ members: [{ slug: 'unique-paths' }, { slug: 'min-path-sum' }] }];
  const c = buildCollections(records, families, new Set(['shipped-one']), [{ id: 'blind75' }]).blind75;
  assert.deepEqual(c.rows, [{ id: 'shipped-one', classic: [{ number: 62, title: 'unique-paths', close: false }, { number: 64, title: 'min-path-sum', close: true }] }]);
  assert.deepEqual(c.missing.map((m) => m.number), [70]);
});

test('buildCollections: rows follow the classic numbering; a problem without a number goes last', () => {
  const records = [
    rec('b', 20, ['blind75'], { contentId: 'second' }),
    rec('a', 5, ['blind75'], { contentId: 'first' }),
    rec('z', null, ['blind75'], { contentId: 'last', platform: 'other', title: 'Zed' }),
  ];
  assert.deepEqual(buildCollections(records, [], null, [{ id: 'blind75' }]).blind75.rows.map((r) => r.id), ['first', 'second', 'last']);
});

test('summaryText and classicLabel, in both languages', () => {
  assert.equal(summaryText('Blind 75', { total: 75, here: 52, close: 10 }, 'en'), 'Blind 75: 52 of 75 here, 10 more as a close version');
  assert.equal(summaryText('Blind 75', { total: 75, here: 75, close: 0 }, 'en'), 'Blind 75: 75 of 75 here');
  assert.equal(summaryText('Blind 75', { total: 75, here: 52, close: 10 }, 'he'), 'Blind 75: 52 מתוך 75 באתר, ועוד 10 כגרסה קרובה');
  assert.equal(summaryText('Blind 75', { total: 75, here: 74, close: 1 }, 'he'), 'Blind 75: 74 מתוך 75 באתר, ועוד אחת כגרסה קרובה');
  assert.equal(classicLabel({ number: 1, title: 'Two Sum' }), '1. Two Sum');
  assert.equal(classicLabel({ number: null, title: 'BinaryGap' }), 'BinaryGap');
});

test('collections.json is fresh, and every row is a problem on the site', () => {
  const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
  const raw = read('../content/index/problems.json');
  const records = Array.isArray(raw) ? raw : raw.problems;
  const shipped = new Set(catalog.filter((p) => p.status === 'available').map((p) => p.id));
  const rebuilt = buildCollections(records, read('../content/families.json').families, shipped);
  assert.deepEqual(read('../src/js/data/collections.json'), rebuilt, 'run: node scripts/content/build-meta.mjs');
  for (const [id, c] of Object.entries(rebuilt)) {
    for (const row of c.rows) assert.ok(shipped.has(row.id), `${id}: ${row.id} is not an available problem`);
    const s = collectionSummary(c);
    assert.equal(s.here + s.close + s.missing, c.total, `${id}: every classic problem is counted once`);
  }
  assert.equal(rebuilt.blind75.total, 75);
});

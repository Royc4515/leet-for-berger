import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/query-intervals/problem.js';

// Brute force: for each query, check every interval. Independent of the reference's union-find.
function brute(intervals, queries) {
  return queries.map((q) => {
    let best = -1;
    for (const [l, r] of intervals) {
      if (l <= q && q <= r && (best === -1 || r - l + 1 < best)) best = r - l + 1;
    }
    return best;
  });
}

// The heap sweep the shipped solutions use, so the test also checks that algorithm.
function sweep(intervals, queries) {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const order = queries.map((_, i) => i).sort((a, b) => queries[a] - queries[b]);
  const heap = [];
  const less = (a, b) => a[0] < b[0];
  const push = (v) => {
    heap.push(v);
    let i = heap.length - 1;
    while (i > 0 && less(heap[i], heap[(i - 1) >> 1])) {
      [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]];
      i = (i - 1) >> 1;
    }
  };
  const pop = () => {
    const last = heap.pop();
    if (heap.length === 0) return;
    heap[0] = last;
    for (let i = 0; ; ) {
      let s = i;
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && less(heap[c], heap[s])) s = c;
      if (s === i) break;
      [heap[i], heap[s]] = [heap[s], heap[i]];
      i = s;
    }
  };
  const ans = new Array(queries.length).fill(-1);
  let i = 0;
  for (const j of order) {
    const q = queries[j];
    while (i < sorted.length && sorted[i][0] <= q) {
      push([sorted[i][1] - sorted[i][0] + 1, sorted[i][1]]);
      i++;
    }
    while (heap.length && heap[0][1] < q) pop();
    if (heap.length) ans[j] = heap[0][0];
  }
  return ans;
}

test('reference and heap sweep match brute force on 2000 random inputs', () => {
  const rnd = mulberry32(1851);
  const pick = (k) => Math.floor(rnd() * k);
  for (let t = 0; t < 2000; t++) {
    const intervals = Array.from({ length: 1 + pick(10) }, () => {
      const l = 1 + pick(20);
      return [l, l + pick(8)];
    });
    const queries = Array.from({ length: 1 + pick(10) }, () => 1 + pick(30));
    const want = brute(intervals, queries);
    assert.deepEqual(reference(intervals, queries), want, JSON.stringify([intervals, queries]));
    assert.deepEqual(sweep(intervals, queries), want, JSON.stringify([intervals, queries]));
  }
});

test('reference matches the heap sweep at the max-size hidden tests', () => {
  for (const t of problem.hiddenTests.filter((c) => c.args[0].length === 100000)) {
    assert.deepEqual(sweep(...t.args), t.expected);
  }
});

test('visible expectations agree with the reference; every test parses; sizes as declared', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    const parsed = problem.parseCustomInput(`${JSON.stringify(t.args[0])}\n${JSON.stringify(t.args[1])}`);
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.args, t.args);
  }
  const max = problem.hiddenTests.filter((t) => t.args[0].length === 100000 && t.args[1].length === 100000);
  assert.ok(max.length >= 2);
  // The all-outside case really is all -1, so a scan cannot stop early on it.
  assert.ok(problem.hiddenTests.some((t) => t.args[1].length === 100000 && t.expected.every((v) => v === -1)));
});

test('custom input parser rejects bad input', () => {
  const p = (a, b) => problem.parseCustomInput(`${a}\n${b}`);
  assert.equal(problem.parseCustomInput('[[1,2]]').ok, false);
  assert.equal(p('[]', '[1]').ok, false);
  assert.equal(p('[[1,2]]', '[]').ok, false);
  assert.equal(p('[[3,2]]', '[1]').ok, false);
  assert.equal(p('[[0,2]]', '[1]').ok, false);
  assert.equal(p('[[1,10000001]]', '[1]').ok, false);
  assert.equal(p('[[1,2,3]]', '[1]').ok, false);
  assert.equal(p('[[1,2]]', '[0]').ok, false);
  assert.equal(p('[[1,2]]', '[1.5]').ok, false);
  assert.equal(p('[[1,2]', '[1]').ok, false);
  assert.deepEqual(p('[[1,10000000],[5,5]]', '[5,10000000]'), { ok: true, args: [[[1, 10000000], [5, 5]], [5, 10000000]] });
  assert.deepEqual(problem.solveReference([[[1, 4], [2, 4]], [2, 9]]), [3, -1]);
});

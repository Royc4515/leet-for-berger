import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/rising-tide/problem.js';

// Brute force: try t = 0, 1, 2, ... and flood-fill the cells at most t from the start each time.
// The first t that reaches the far corner is the answer. O(n^4), fine on tiny grids, and
// independent of the heap-based reference.
function brute(grid) {
  const n = grid.length;
  for (let t = 0; ; t++) {
    if (grid[0][0] > t) continue;
    const seen = Array.from({ length: n }, () => new Array(n).fill(false));
    seen[0][0] = true;
    const stack = [[0, 0]];
    while (stack.length) {
      const [i, j] = stack.pop();
      if (i === n - 1 && j === n - 1) return t;
      for (const [x, y] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (x >= 0 && x < n && y >= 0 && y < n && !seen[x][y] && grid[x][y] <= t) {
          seen[x][y] = true;
          stack.push([x, y]);
        }
      }
    }
  }
}

function randomPermutationGrid(rnd, n) {
  const flat = Array.from({ length: n * n }, (_, i) => i);
  for (let i = flat.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [flat[i], flat[j]] = [flat[j], flat[i]];
  }
  return Array.from({ length: n }, (_, i) => flat.slice(i * n, i * n + n));
}

const asInput = (grid) => JSON.stringify(grid);

test('reference matches brute force on 1500 random permutation grids', () => {
  const rnd = mulberry32(778);
  let cornerAnswers = 0;
  for (let t = 0; t < 1500; t++) {
    const n = 1 + Math.floor(rnd() * 6);
    const g = randomPermutationGrid(rnd, n);
    const want = brute(g);
    assert.equal(reference(g), want, JSON.stringify(g));
    if (want === Math.max(g[0][0], g[n - 1][n - 1])) cornerAnswers++;
  }
  // Both kinds of answer occur: a corner's own value, and a higher cell on the way.
  assert.ok(cornerAnswers > 150 && cornerAnswers < 1350, String(cornerAnswers));
});

test('visible expectations agree; 15 valid cases; max-size cases present', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.equal(reference(...t.args), t.expected);
  const all = [...problem.visibleTests, ...problem.hiddenTests];
  for (const t of all) {
    const parsed = problem.parseCustomInput(asInput(t.args[0]));
    assert.equal(parsed.ok, true);
    assert.equal(problem.solveReference(parsed.args), t.expected);
  }
  const big = problem.hiddenTests.filter((t) => t.args[0].length === 300);
  assert.ok(big.length >= 2);
  // The snake and random cases need tens of thousands of steps of t past the corners' values,
  // which is what makes "try every t" too slow.
  assert.ok(big.some((t) => t.expected - Math.max(t.args[0][0][0], t.args[0][299][299]) > 40000));
  // Both corner traps are present: the answer is the end cell's own value, and the start cell's.
  assert.ok(big.some((t) => t.expected === t.args[0][299][299] && t.expected === 89999));
  assert.ok(big.some((t) => t.expected === t.args[0][0][0] && t.expected === 89999));
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('not json').ok, false);
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1]]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1],[2]]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1],[1,3]]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1],[2,4]]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1],[2,-3]]').ok, false);
  assert.equal(problem.parseCustomInput('[[0,1.5],[2,3]]').ok, false);
  assert.deepEqual(problem.parseCustomInput(' [[0,3],[2,1]] ').args, [[[0, 3], [2, 1]]]);
  assert.deepEqual(problem.parseCustomInput('[[0]]').args, [[[0]]]);
});

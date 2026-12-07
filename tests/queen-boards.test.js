import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/queen-boards/problem.js';

// Pairwise check: a column list (one queen per row) is valid when no two queens share a column
// or a diagonal. Independent of the occupancy flags the reference uses.
function valid(cols) {
  for (let a = 0; a < cols.length; a++) {
    for (let b = a + 1; b < cols.length; b++) {
      if (cols[a] === cols[b] || Math.abs(cols[a] - cols[b]) === b - a) return false;
    }
  }
  return true;
}

const toBoard = (cols) => cols.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(cols.length - 1 - c));
const toCols = (board) => board.map((row) => row.indexOf('Q'));

// Brute force: every one of the n^n column lists in counting order (which is already the
// lexicographic order the statement asks for), kept when the pairwise check passes.
function brute(n) {
  const out = [];
  const cols = new Array(n).fill(0);
  for (;;) {
    if (valid(cols)) out.push(toBoard(cols));
    let i = n - 1;
    while (i >= 0 && cols[i] === n - 1) cols[i--] = 0;
    if (i < 0) return out;
    cols[i]++;
  }
}

test('reference matches brute force for every n the constraints allow', () => {
  const counts = [1, 0, 0, 2, 10, 4, 40, 92, 352];
  for (let n = 1; n <= 9; n++) {
    const got = reference(n);
    assert.equal(got.length, counts[n - 1], `n = ${n}`);
    // n^n is 387 million at n = 9, so the full brute force stops at 8.
    if (n <= 8) assert.deepEqual(got, brute(n), `n = ${n}`);
  }
});

test('1000 random placements: valid exactly when the reference lists them', () => {
  const rnd = mulberry32(51);
  const lists = new Map();
  for (let n = 1; n <= 9; n++) lists.set(n, new Set(reference(n).map((b) => toCols(b).join(','))));
  let hits = 0;
  for (let t = 0; t < 1000; t++) {
    const n = 1 + Math.floor(rnd() * 9);
    // Half the samples are permutations, so valid boards show up often enough to matter.
    let cols;
    if (t % 2 === 0) {
      cols = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [cols[i], cols[j]] = [cols[j], cols[i]];
      }
    } else {
      cols = Array.from({ length: n }, () => Math.floor(rnd() * n));
    }
    const listed = lists.get(n).has(cols.join(','));
    assert.equal(listed, valid(cols), `n = ${n}, cols = ${cols}`);
    if (listed) hits++;
  }
  assert.ok(hits >= 20, `only ${hits} valid samples`);
});

test('every listed board is valid, well formed and in column-list order', () => {
  for (let n = 1; n <= 9; n++) {
    const boards = reference(n);
    for (const b of boards) {
      assert.equal(b.length, n);
      for (const row of b) assert.match(row, new RegExp(`^\\.*Q\\.*$`));
      for (const row of b) assert.equal(row.length, n);
      assert.ok(valid(toCols(b)));
    }
    for (let k = 1; k < boards.length; k++) {
      const p = toCols(boards[k - 1]);
      const q = toCols(boards[k]);
      const i = p.findIndex((v, idx) => v !== q[idx]);
      assert.ok(i >= 0 && p[i] < q[i], `n = ${n}, boards ${k - 1} and ${k} out of order`);
    }
  }
});

test('visible expectations agree; max-size cases; inputs are valid', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(reference(...t.args), t.expected);
  assert.ok(problem.hiddenTests.filter((t) => t.args[0] === 9).length >= 2);
  const covered = new Set(problem.hiddenTests.map((t) => t.args[0]));
  for (let n = 1; n <= 9; n++) assert.ok(covered.has(n), `hidden tests miss n = ${n}`);
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) assert.equal(problem.parseCustomInput(String(t.args[0])).ok, true);
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('0').ok, false);
  assert.equal(problem.parseCustomInput('10').ok, false);
  assert.equal(problem.parseCustomInput('-3').ok, false);
  assert.equal(problem.parseCustomInput('4.5').ok, false);
  assert.equal(problem.parseCustomInput('abc').ok, false);
  assert.equal(problem.parseCustomInput('').ok, false);
  assert.deepEqual(problem.parseCustomInput(' 8 ').args, [8]);
});

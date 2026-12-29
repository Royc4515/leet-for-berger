import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/js/engine/rng.js';
import problem, { reference } from '../src/js/problems/enclosed-regions/problem.js';

// Brute force: for every 'O', search (explicit stack) for an edge cell through 'O' cells; flip it
// when none is found. Quadratic, fine on small boards, and independent of the edge-flood reference.
function brute(board) {
  const m = board.length;
  const n = board[0].length;
  const out = board.map((row) => row.split(''));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (board[i][j] !== 'O') continue;
      const seen = new Set([i * n + j]);
      const stack = [[i, j]];
      let edge = false;
      while (stack.length && !edge) {
        const [r, c] = stack.pop();
        if (r === 0 || c === 0 || r === m - 1 || c === n - 1) edge = true;
        for (const [x, y] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
          if (x >= 0 && x < m && y >= 0 && y < n && board[x][y] === 'O' && !seen.has(x * n + y)) {
            seen.add(x * n + y);
            stack.push([x, y]);
          }
        }
      }
      if (!edge) out[i][j] = 'X';
    }
  }
  return out.map((row) => row.join(''));
}

/** Longest shortest path from an edge 'O' through 'O' cells: how deep a border flood goes. */
function floodDepth(board) {
  const m = board.length;
  const n = board[0].length;
  const dist = new Int32Array(m * n).fill(-1);
  const queue = [];
  for (let r = 0; r < m; r++)
    for (let c = 0; c < n; c++)
      if ((r === 0 || c === 0 || r === m - 1 || c === n - 1) && board[r][c] === 'O') {
        dist[r * n + c] = 0;
        queue.push(r * n + c);
      }
  let max = 0;
  for (let h = 0; h < queue.length; h++) {
    const cell = queue[h];
    const r = Math.floor(cell / n);
    const c = cell % n;
    for (const [x, y] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (x < 0 || x >= m || y < 0 || y >= n || board[x][y] !== 'O' || dist[x * n + y] >= 0) continue;
      dist[x * n + y] = dist[cell] + 1;
      max = Math.max(max, dist[x * n + y]);
      queue.push(x * n + y);
    }
  }
  return max;
}

test('reference matches brute force on 2000 random small boards', () => {
  const rnd = mulberry32(130);
  for (let t = 0; t < 2000; t++) {
    const m = 1 + Math.floor(rnd() * 8);
    const n = 1 + Math.floor(rnd() * 8);
    const density = rnd();
    const board = Array.from({ length: m }, () => Array.from({ length: n }, () => (rnd() < density ? 'O' : 'X')).join(''));
    assert.deepEqual(reference(board), brute(board), JSON.stringify(board));
  }
});

test('reference does not change its input', () => {
  const board = ['XXXX', 'XOOX', 'XXOX', 'XOXX'];
  const copy = board.slice();
  reference(board);
  assert.deepEqual(board, copy);
});

test('visible expectations agree with brute force; 15 valid cases; max-size boards', () => {
  assert.equal(problem.visibleTests.length, 5);
  assert.equal(problem.hiddenTests.length, 10);
  for (const t of problem.visibleTests) assert.deepEqual(brute(t.args[0]), t.expected);
  for (const t of problem.hiddenTests.filter((h) => h.args[0].length * h.args[0][0].length <= 10000)) {
    assert.deepEqual(brute(t.args[0]), t.expected);
  }
  for (const t of [...problem.visibleTests, ...problem.hiddenTests]) {
    assert.equal(problem.parseCustomInput(JSON.stringify(t.args[0])).ok, true);
    assert.equal(t.expected.length, t.args[0].length);
  }
  const full = problem.hiddenTests.filter((t) => t.args[0].length === 200 && t.args[0][0].length === 200);
  assert.ok(full.length >= 2);
  const count = (rows) => rows.join('').split('O').length - 1;
  // A fully enclosed 198 x 198 interior: a search per cell floods 39,204 cells each time.
  assert.ok(full.some((t) => count(t.args[0]) === 198 * 198 && count(t.expected) === 0));
  // The snake and the spiral: unchanged boards whose border flood is about 20,000 cells deep.
  const deep = full.filter((t) => floodDepth(t.args[0]) > 19000);
  assert.equal(deep.length, 2);
  for (const t of deep) assert.deepEqual(t.expected, t.args[0]);
});

test('custom input parser', () => {
  assert.equal(problem.parseCustomInput('[]').ok, false);
  assert.equal(problem.parseCustomInput('["XO","X"]').ok, false);
  assert.equal(problem.parseCustomInput('["XA"]').ok, false);
  assert.equal(problem.parseCustomInput('["xo"]').ok, false);
  assert.equal(problem.parseCustomInput('[""]').ok, false);
  assert.equal(problem.parseCustomInput('[["X","O"]]').ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(Array(201).fill('X'))).ok, false);
  assert.equal(problem.parseCustomInput(JSON.stringify(['O'.repeat(201)])).ok, false);
  assert.equal(problem.parseCustomInput('not json').ok, false);
  assert.deepEqual(problem.parseCustomInput('["XO","OX"]').args, [['XO', 'OX']]);
});

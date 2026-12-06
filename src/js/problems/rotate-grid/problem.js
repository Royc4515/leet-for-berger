/**
 * Problem: Rotate Grid
 *
 * Turn a square matrix a quarter turn clockwise without a second matrix. The standard trick is
 * two easy in-place moves that compose into the hard one: transpose (swap across the main
 * diagonal), then reverse each row. The harness judges the returned matrix, so solutions rotate
 * the input in place and return it.
 */

import { mulberry32 } from '../../engine/rng.js';

/**
 * Reference: transpose, then mirror each row, all in place on a copy.
 * @param {number[][]} matrix
 * @returns {number[][]} the matrix rotated 90 degrees clockwise
 */
export function reference(matrix) {
  // The reference also computes hidden expectations, so it must not mutate its argument.
  const g = matrix.map((row) => [...row]);
  const n = g.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) [g[i][j], g[j][i]] = [g[j][i], g[i][j]];
  }
  for (const row of g) row.reverse();
  return g;
}

const MAX_N = 20;
const MAX_ABS = 1000;

/** An n x n matrix of seeded values in [-1000, 1000]. */
function randomSquare(seed, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS));
}

/** An n x n matrix holding 1..n*n row by row, so a misplaced cell is easy to spot. */
const counting = (n) => Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => r * n + c + 1));

const visible = [
  { args: [counting(3)], expected: [[7, 4, 1], [8, 5, 2], [9, 6, 3]], note: 'The first column, read bottom to top, becomes the first row.' },
  { args: [counting(4)], expected: [[13, 9, 5, 1], [14, 10, 6, 2], [15, 11, 7, 3], [16, 12, 8, 4]], note: 'An even size has no center cell.' },
  { args: [[[42]]], expected: [[42]], note: 'A 1 x 1 matrix does not change.' },
  { args: [[[1, 2], [3, 4]]], expected: [[3, 1], [4, 2]], note: 'Each corner moves one corner clockwise.' },
  { args: [[[-5, 0, 5], [0, 0, 0], [5, 0, -5]]], expected: [[5, 0, -5], [0, 0, 0], [-5, 0, 5]], note: 'Negative values move like any other.' },
];

// Hidden tests: odd and even sizes (the center cell and the ring count are where in-place loops
// go wrong), repeated values, a rotation done counterclockwise by mistake, and full 20 x 20 grids.
const hiddenArgs = [
  [[[-1000]]],
  [[[0, -1], [1000, 7]]],
  [counting(5)],
  [counting(6)],
  [[[1, 1, 2, 2], [1, 1, 2, 2], [3, 3, 4, 4], [3, 3, 4, 4]]],
  [randomSquare(7, 7)],
  [randomSquare(11, 8)],
  [randomSquare(13, MAX_N - 1)],
  [randomSquare(17, MAX_N)],
  [counting(MAX_N)],
];

export const problem = {
  id: 'rotate-grid',
  title: 'Rotate Grid',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Matrix', 'Transpose and Reflect', 'In-Place'],
  timeLimitMs: 2000,
  argNames: ['matrix'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an <code>n x n</code> grid of integers <code>matrix</code>. Rotate it a
    quarter turn (90 degrees) clockwise: the left column, read from bottom to top, becomes the
    top row, and so on.</p>
    <p>Aim to do it <strong>in place</strong>: rearrange the values inside <code>matrix</code>
    itself instead of filling a second <code>n x n</code> grid. When you are done, return
    <code>matrix</code> so it can be checked.</p>
  `,
  constraints: [
    '1 <= n <= 20',
    'matrix has n rows of n values each',
    '-1000 <= matrix[i][j] <= 1000',
    'Target complexity: O(n^2) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `matrix = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'With a second grid this is easy. For the cell at row i, column j, where does its value end up?',
    'Without a second grid, writing one value overwrites another. Which group of cells trade places with each other?',
    'Can you build the rotation from simpler in-place moves, like a mirror across a diagonal or a line?',
    'Which pairs does a mirror across the main diagonal swap, and how do you avoid swapping each pair twice?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>A clockwise quarter turn is two in-place moves done one after the other: transpose the grid (swap
    <code>matrix[i][j]</code> with <code>matrix[j][i]</code>), then reverse every row.</p>
    <h4>Why it works</h4>
    <p>Rotating clockwise sends the value at row <code>i</code>, column <code>j</code> to row
    <code>j</code>, column <code>n - 1 - i</code>. The transpose moves it to <code>(j, i)</code>, and
    reversing row <code>j</code> moves column <code>i</code> to column <code>n - 1 - i</code>. Both
    moves are made of plain swaps, so no value is overwritten before it is read.</p>
    <h4>Complexity</h4>
    <p>O(n^2) time: each cell is touched a constant number of times. O(1) extra space. Writing into a
    second grid is just as fast but needs O(n^2) extra space, which the statement asks you to avoid.</p>
    <h4>Pitfall</h4>
    <p>Running the transpose over every pair <code>(i, j)</code> instead of only <code>j &gt; i</code>:
    each pair is swapped twice and the grid ends up unchanged. Reversing the order of the rows instead
    of the values inside each row gives a counterclockwise turn.</p>
    <h4>Brute force first</h4>
    <p>Allocate a second <code>n x n</code> grid, write <code>copy[j][n - 1 - i] = matrix[i][j]</code>
    for every cell, then copy it back. It is correct by the formula and already O(n^2) time, which is
    optimal since every cell moves. What it wastes is memory: O(n^2) extra space, 400 cells at
    n = 20, plus a second full pass to copy back. The transpose and the row reversal reach the same
    result with plain swaps and O(1) extra space.</p>
    <h4>Trace</h4>
    <p>On <code>matrix = [[1,2,3],[4,5,6],[7,8,9]]</code>, swaps run only for <code>j &gt; i</code>:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>step</th><th>move</th><th>grid after</th></tr></thead>
      <tbody>
        <tr><td>1</td><td>swap (0,1) and (1,0)</td><td>[[1,4,3],[2,5,6],[7,8,9]]</td></tr>
        <tr><td>2</td><td>swap (0,2) and (2,0)</td><td>[[1,4,7],[2,5,6],[3,8,9]]</td></tr>
        <tr><td>3</td><td>swap (1,2) and (2,1)</td><td>[[1,4,7],[2,5,8],[3,6,9]]</td></tr>
        <tr><td>4</td><td>reverse row 0</td><td>[[7,4,1],[2,5,8],[3,6,9]]</td></tr>
        <tr><td>5</td><td>reverse row 1</td><td>[[7,4,1],[8,5,2],[3,6,9]]</td></tr>
        <tr><td>6</td><td>reverse row 2: return <code>[[7,4,1],[8,5,2],[9,6,3]]</code></td><td>[[7,4,1],[8,5,2],[9,6,3]]</td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Rotate counterclockwise: transpose, then reverse the order of the rows (or reverse each column).</li>
      <li>Rotate by 180 degrees: reverse the order of the rows, then reverse each row, or swap each cell with <code>(n - 1 - i, n - 1 - j)</code>.</li>
      <li>Do it in one pass: rotate ring by ring, moving four cells at a time in a cycle with one temporary value.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you write down where <code>(i, j)</code> lands before coding, then explain why the transpose
    loop starts at <code>j = i + 1</code>. Checking an even size such as 4 x 4 out loud shows you know
    there is no center cell to special-case.</p>
  `,

  signature: {
    name: 'rotateGrid',
    params: [{ name: 'matrix', type: 'int[][]' }],
    returns: 'int[][]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: the matrix as a JSON array of rows, for example [[1,2],[3,4]].
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let matrix;
    try {
      matrix = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the matrix as a JSON array of rows, for example [[1,2],[3,4]].' };
    }
    if (!Array.isArray(matrix) || matrix.length < 1 || matrix.length > MAX_N) return { ok: false, error: 'The matrix must have 1 to 20 rows.' };
    const n = matrix.length;
    if (!matrix.every((row) => Array.isArray(row) && row.length === n)) return { ok: false, error: 'The matrix must be square: n rows of n values.' };
    if (!matrix.every((row) => row.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_ABS))) return { ok: false, error: 'Values must be integers from -1000 to 1000.' };
    return { ok: true, args: [matrix] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
};

export default problem;

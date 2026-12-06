/**
 * Problem: Spiral Order
 *
 * Read a matrix clockwise from the outside in. The classic boundary-shrinking walk: keep four
 * walls (top, bottom, left, right), sweep one side, move that wall inward. The bugs live in the
 * last layer of a non-square matrix, where a single leftover row or column gets read twice.
 */

import { mulberry32 } from '../../engine/rng.js';

/**
 * Reference: four shrinking boundaries.
 * @param {number[][]} matrix
 * @returns {number[]} every value in clockwise spiral order
 */
export function reference(matrix) {
  const out = [];
  let top = 0;
  let bottom = matrix.length - 1;
  let left = 0;
  let right = matrix[0].length - 1;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) out.push(matrix[top][c]);
    for (let r = top + 1; r <= bottom; r++) out.push(matrix[r][right]);
    // A single remaining row or column was fully read by the two sweeps above.
    if (top < bottom && left < right) {
      for (let c = right - 1; c >= left; c--) out.push(matrix[bottom][c]);
      for (let r = bottom - 1; r > top; r--) out.push(matrix[r][left]);
    }
    top++;
    bottom--;
    left++;
    right--;
  }
  return out;
}

const MAX_DIM = 10;
const MAX_ABS = 100;

/** An m x n matrix of seeded values in [-100, 100]. */
function randomMatrix(seed, m, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS));
}

/** An m x n matrix holding 1..m*n row by row, so the spiral order is easy to eyeball. */
const counting = (m, n) => Array.from({ length: m }, (_, r) => Array.from({ length: n }, (_, c) => r * n + c + 1));

const visible = [
  { args: [counting(3, 3)], expected: [1, 2, 3, 6, 9, 8, 7, 4, 5], note: 'Outer ring clockwise, then the center.' },
  { args: [counting(3, 4)], expected: [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7], note: 'The inner layer of a 3 x 4 matrix is a single row.' },
  { args: [[[7]]], expected: [7], note: 'One cell.' },
  { args: [[[4, -2, 9, 0]]], expected: [4, -2, 9, 0], note: 'A single row is read left to right, once.' },
  { args: [[[5], [6], [-1]]], expected: [5, 6, -1], note: 'A single column is read top to bottom, once.' },
];

// Hidden tests: wide and tall shapes whose last layer is one row or one column (the double-read
// bug), 2 x 2, and full 10 x 10 matrices plus near-square ones at the size limit.
const hiddenArgs = [
  [counting(2, 2)],
  [counting(2, 3)],
  [counting(3, 2)],
  [randomMatrix(3, 3, 5)],
  [randomMatrix(5, 5, 3)],
  [randomMatrix(7, 1, MAX_DIM)],
  [randomMatrix(11, MAX_DIM, 1)],
  [randomMatrix(13, MAX_DIM, MAX_DIM)],
  [randomMatrix(17, MAX_DIM, MAX_DIM - 1)],
  [randomMatrix(19, MAX_DIM - 1, MAX_DIM)],
];

export const problem = {
  id: 'spiral-order',
  title: 'Spiral Order',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Matrix', 'Simulation', 'Boundary Shrinking'],
  timeLimitMs: 2000,
  argNames: ['matrix'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given a rectangular grid of integers <code>matrix</code> with <code>m</code> rows
    and <code>n</code> columns. Start at the top-left cell and walk clockwise around the outer
    edge: right along the top row, down the right column, left along the bottom row, up the left
    column. Then continue the same way on the next layer inside, until every cell is visited.</p>
    <p>Return the values in the order you visit them. Each cell appears exactly once.</p>
  `,
  constraints: [
    '1 <= m, n <= 10 (the grid does not have to be square)',
    '-100 <= matrix[i][j] <= 100',
    'Target complexity: O(m * n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `matrix = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'After you finish the top row, which row or column can you never visit again?',
    'Which four numbers are enough to describe the part of the grid that is still unvisited?',
    'Trace a 3 x 4 grid by hand. What does the innermost layer look like, and how many sides does it have?',
    'When only one row or one column is left, which of your four sweeps would read it a second time?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Keep four walls, <code>top</code>, <code>bottom</code>, <code>left</code> and <code>right</code>,
    around the part of the grid not yet visited. Read the top row left to right, the right column
    downward, the bottom row right to left and the left column upward, then move all four walls one step
    inward.</p>
    <h4>Why it works</h4>
    <p>Each sweep reads one side of the current layer, and each starts one cell past the corner the
    previous sweep already took, so every corner is read once. After the walls move inward, the
    unvisited cells form the next inner layer, so the same four sweeps continue the clockwise order
    until the walls cross.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time: every cell is read exactly once. O(1) extra space besides the output array.</p>
    <h4>Pitfall</h4>
    <p>The last layer of a non-square grid can be a single row or a single column. The first two sweeps
    already read it, and running the bottom and left sweeps as well reads it a second time, backwards.
    The shipped solution runs those two only while <code>top &lt; bottom</code> and <code>left &lt;
    right</code>.</p>
    <h4>Brute force first</h4>
    <p>Simulate a walker: keep a direction, step forward, and turn right whenever the next cell is outside
    the grid or already marked in a <code>visited</code> grid. It is correct and already O(m * n), which
    is at most 100 cells here, but it spends O(m * n) extra memory on the marks and a bounds check on
    every step. The four walls replace the visited grid with four numbers.</p>
    <h4>Trace</h4>
    <p>On <code>matrix = [[1,2,3,4],[5,6,7,8],[9,10,11,12]]</code>:</p>
    <table class="trace" data-case="2">
      <thead><tr><th>top, bottom, left, right</th><th>sweep</th><th>values read</th></tr></thead>
      <tbody>
        <tr><td>0, 2, 0, 3</td><td>top row, rightward</td><td>[1,2,3,4]</td></tr>
        <tr><td>0, 2, 0, 3</td><td>right column, downward</td><td>[8,12]</td></tr>
        <tr><td>0, 2, 0, 3</td><td>bottom row, leftward</td><td>[11,10,9]</td></tr>
        <tr><td>0, 2, 0, 3</td><td>left column, upward</td><td>[5]</td></tr>
        <tr><td>1, 1, 1, 2</td><td>top row, rightward</td><td>[6,7]</td></tr>
        <tr><td>1, 1, 1, 2</td><td>right column: empty; one row left, so skip the last two</td><td>[]</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[1,2,3,4,8,12,11,10,9,5,6,7]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Build an n x n grid filled 1 to n^2 in spiral order: the same four walls, writing instead of reading.</li>
      <li>Counter-clockwise, or starting from the center: change the sweep order, or reverse a clockwise walk.</li>
      <li>Rotate the grid 90 degrees in place: swap layer by layer with the same walls, O(1) extra space.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Clear names for the four walls and a stated guard for the last single row or column, found by
    tracing a non-square grid before running the code. Candidates who test 1 x n and m x 1 shapes first
    rarely ship the double-read bug.</p>
  `,

  signature: {
    name: 'spiralOrder',
    params: [{ name: 'matrix', type: 'int[][]' }],
    returns: 'int[]',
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
    if (!Array.isArray(matrix) || matrix.length < 1 || matrix.length > MAX_DIM) return { ok: false, error: 'The matrix must have 1 to 10 rows.' };
    if (!matrix.every((row) => Array.isArray(row))) return { ok: false, error: 'Every row must be a JSON array.' };
    const n = matrix[0].length;
    if (n < 1 || n > MAX_DIM) return { ok: false, error: 'Rows must have 1 to 10 values.' };
    if (!matrix.every((row) => row.length === n)) return { ok: false, error: 'Every row must have the same length.' };
    if (!matrix.every((row) => row.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_ABS))) return { ok: false, error: 'Values must be integers from -100 to 100.' };
    return { ok: true, args: [matrix] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // A square grid of n cells: the walk reads every cell once. Rows are built with Array.from:
  // packed arrays copy about 4 times faster than holey ones, and every timed call pays for a copy
  // of the grid outside the clock.
  growth: {
    target: 'n',
    n: 'matrix.length * matrix[0].length',
    sizes: [131072, 262144, 524288, 1048576, 2097152],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const side = Math.round(Math.sqrt(n));
      return [Array.from({ length: side }, () => Array.from({ length: side }, () => Math.floor(rnd() * (2 * MAX_ABS + 1)) - MAX_ABS))];
    },
  },
};

export default problem;

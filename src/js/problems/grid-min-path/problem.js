/**
 * Problem: Grid Minimum Path
 *
 * The cheapest walk from the top-left cell to the bottom-right cell of a grid of non-negative
 * costs, moving only right or down. A cell can only be entered from above or from the left, so
 * its cheapest arrival cost is its own cost plus the smaller of those two: one pass, row by row,
 * keeping a single row of answers, O(m * n) time and O(n) extra space.
 *
 * Classic wrong answers: a greedy walk that always steps to the cheaper neighbor (it can be lured
 * into an expensive region), and plain recursion without memoization, which explores every one of
 * the C(m + n - 2, m - 1) paths (about 10^118 on a 200 x 200 grid). Max-size hidden tests make the
 * second time out. Forgetting that the first row and column have only one way in is the usual
 * off-by-one.
 */

import { mulberry32 } from '../../engine/rng.js';
import { intGrid } from '../../engine/growth-inputs.js';

const MAX_SIDE = 200;
const MAX_VAL = 200;

/**
 * Reference: one row of best arrival costs, updated left to right for each grid row.
 * @param {number[][]} grid
 * @returns {number}
 */
export function reference(grid) {
  const n = grid[0].length;
  const best = new Array(n).fill(Infinity);
  best[0] = 0;
  for (const row of grid) {
    best[0] += row[0];
    for (let j = 1; j < n; j++) best[j] = Math.min(best[j], best[j - 1]) + row[j];
  }
  return best[n - 1];
}

function randomGrid(seed, m, n, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * (hi + 1))));
}

/**
 * Every cell costs `wall` except a random right/down staircase from corner to corner, which costs
 * 0 or 1, plus cheap decoy cells next to the start that lead into the wall. A greedy walk takes
 * the decoys; the answer is the staircase.
 */
function corridor(seed, m, n, wall) {
  const rnd = mulberry32(seed);
  const g = Array.from({ length: m }, () => new Array(n).fill(wall));
  let i = 0;
  let j = 0;
  g[0][0] = 1;
  while (i < m - 1 || j < n - 1) {
    if (i === m - 1 || (j < n - 1 && rnd() < 0.5)) j++;
    else i++;
    g[i][j] = Math.floor(rnd() * 2);
  }
  // Decoys: zero-cost cells beside the corridor's first step, so the cheaper neighbor is a trap.
  if (n > 1 && g[0][1] === wall) g[0][1] = 0;
  else if (m > 1 && g[1][0] === wall) g[1][0] = 0;
  return g;
}

const visible = [
  { args: [[[2, 7, 1], [1, 6, 2], [5, 1, 3]]], expected: 12, note: 'Down, down, right, right: 2 + 1 + 5 + 1 + 3 = 12.' },
  { args: [[[1, 2, 3], [4, 5, 6]]], expected: 12, note: 'Right, right, down: 1 + 2 + 3 + 6 = 12.' },
  { args: [[[5]]], expected: 5, note: 'The start is also the end, and its cost counts.' },
  {
    args: [[[1, 1, 99], [5, 99, 99], [1, 1, 1]]],
    expected: 9,
    note: 'Always stepping to the cheaper neighbor goes right first and must cross a 99. Going down first costs 1 + 5 + 1 + 1 + 1 = 9.',
  },
  { args: [[[3], [0], [4]]], expected: 7, note: 'A single column has only one path: 3 + 0 + 4 = 7.' },
];

// Hidden tests: a single cell, a single row and a single column at full length, many ties, a
// greedy trap, then full 200 x 200 grids (all walls, random costs, small costs, a hidden zero
// corridor) and a 137 x 200 grid. Recursion without memoization explores every path and never
// finishes on these.
const hiddenArgs = [
  [[[MAX_VAL]]],
  [randomGrid(211, 1, MAX_SIDE, MAX_VAL)],
  [randomGrid(223, MAX_SIDE, 1, MAX_VAL)],
  [randomGrid(227, 30, 30, 3)],
  [corridor(229, 9, 7, 150)],
  [Array.from({ length: MAX_SIDE }, () => new Array(MAX_SIDE).fill(MAX_VAL))],
  [randomGrid(233, MAX_SIDE, MAX_SIDE, MAX_VAL)],
  [randomGrid(239, MAX_SIDE, MAX_SIDE, 9)],
  [corridor(241, MAX_SIDE, MAX_SIDE, MAX_VAL)],
  [randomGrid(251, 137, MAX_SIDE, MAX_VAL)],
];

export const problem = {
  id: 'grid-min-path',
  title: 'Grid Minimum Path',
  difficulty: 'Medium',
  topics: ['dp'],
  patterns: ['2D DP', 'Rolling Array', 'Grid'],
  timeLimitMs: 2000,
  argNames: ['grid'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an <code>m x n</code> grid of non-negative integers <code>grid</code>, where
    each value is the cost of stepping on that cell.</p>
    <p>Start on the top-left cell and walk to the bottom-right cell. Each step moves exactly one cell
    <strong>right</strong> or one cell <strong>down</strong>; you never move up or left.</p>
    <p>Return the smallest possible total cost of a walk, counting every cell it touches, including
    the first and the last.</p>
  `,
  constraints: [
    '1 <= m, n <= 200',
    '0 <= grid[i][j] <= 200',
    'Target complexity: O(m * n) time, O(n) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `grid = ${JSON.stringify(t.args[0])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'From which cells can a walk arrive at a given cell, if it only moves right or down?',
    'If you knew the cheapest cost to reach both of those cells, what would be the cheapest cost to reach this one?',
    'Which cells have only one way in, and what does that mean for their cost?',
    'In what order can you fill in the cells so the ones you depend on are always done first?',
    'When you are filling row i, which earlier rows do you still need to keep?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Let <code>best[i][j]</code> be the cheapest cost of a walk from the start to cell
    <code>(i, j)</code>. A walk enters that cell from above or from the left, so
    <code>best[i][j] = grid[i][j] + min(best[i-1][j], best[i][j-1])</code>, using only the neighbor
    that exists on the first row and column. The answer is the bottom-right value.</p>
    <h4>Why it works</h4>
    <p>Any cheapest walk to <code>(i, j)</code> ends with a cheapest walk to the cell it came from;
    otherwise swapping in a cheaper prefix would make it cheaper still. Costs are never negative and
    moves only go right or down, so filling rows top to bottom, each left to right, settles both
    neighbors before the cell that needs them.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time, one constant-time update per cell. Row <code>i</code> only reads row
    <code>i - 1</code>, so a single array of <code>n</code> values, overwritten left to right, is
    enough: O(n) extra space.</p>
    <h4>Pitfall</h4>
    <p>Stepping greedily to the cheaper neighbor can lead into an expensive region that the walk
    cannot leave. Plain recursion without remembering answers revisits the same cells along
    exponentially many paths and times out on a 200 x 200 grid.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'minPathSum',
    params: [{ name: 'grid', type: 'int[][]' }],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: the grid as a JSON array of rows.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let grid;
    try {
      grid = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the grid as a JSON array of rows, for example [[2,7,1],[1,6,2],[5,1,3]].' };
    }
    if (!Array.isArray(grid) || grid.length < 1 || grid.length > MAX_SIDE) return { ok: false, error: 'The grid needs 1 to 200 rows.' };
    const n = Array.isArray(grid[0]) ? grid[0].length : 0;
    if (n < 1 || n > MAX_SIDE) return { ok: false, error: 'Each row needs 1 to 200 values.' };
    if (!grid.every((row) => Array.isArray(row) && row.length === n)) return { ok: false, error: 'All rows must have the same length.' };
    if (!grid.every((row) => row.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_VAL))) return { ok: false, error: 'Values must be integers from 0 to 200.' };
    return { ok: true, args: [grid] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // A square grid of n cells with costs in range: the shipped solution touches each cell once.
  // Every cell is needed (there is no early exit), and a solution that recomputes rows or recurses
  // without memoization grows far faster than n.
  growth: {
    target: 'n',
    n: 'rows * cols',
    sizes: [16384, 32768, 65536, 131072, 262144, 524288, 1048576],
    input: (n, seed) => [intGrid(n, mulberry32(seed), { min: 0, max: MAX_VAL })],
  },
};

export default problem;

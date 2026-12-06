/**
 * Problem: Two Ocean Flow
 *
 * Which cells of a height map drain into both oceans. Asking each cell "where can my water go?"
 * repeats the same search from every cell, O((m * n)^2) on a flat or sloped map. Turning the
 * question around makes it linear: water reaches an ocean from a cell exactly when you can climb
 * from that ocean's border to the cell through neighbors of equal or greater height. Two climbs,
 * one per ocean, each visit a cell at most once, and the answer is the cells both climbs reached.
 *
 * The other trap is depth. A recursive climb follows one corridor, and the walled snake in the
 * hidden tests is a single rising corridor of about 20,000 cells, which overflows Python's stack
 * (and can overflow a browser's). The reference and solutions use a queue.
 *
 * Output order is fixed so judging is exact: cells sorted by row, then by column. A row-major scan
 * of the two reach marks produces that order with no sort.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_SIDE = 200;
const MAX_HEIGHT = 100000;

/**
 * One climb from the given border cells: marks every cell whose water can reach them.
 * @param {number[][]} heights
 * @param {number[]} starts flat indices r * n + c
 * @returns {Uint8Array}
 */
function climb(heights, starts) {
  const m = heights.length;
  const n = heights[0].length;
  const seen = new Uint8Array(m * n);
  const queue = new Int32Array(m * n);
  let tail = 0;
  for (const s of starts) {
    if (seen[s]) continue;
    seen[s] = 1;
    queue[tail++] = s;
  }
  for (let head = 0; head < tail; head++) {
    const cell = queue[head];
    const r = Math.floor(cell / n);
    const c = cell % n;
    const h = heights[r][c];
    for (const [x, y] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (x < 0 || x >= m || y < 0 || y >= n || seen[x * n + y] || heights[x][y] < h) continue;
      seen[x * n + y] = 1;
      queue[tail++] = x * n + y;
    }
  }
  return seen;
}

/**
 * Reference: one breadth-first climb from each ocean's border, then a row-major scan.
 * @param {number[][]} heights
 * @returns {number[][]} [row, col] pairs sorted by row, then column
 */
export function reference(heights) {
  const m = heights.length;
  const n = heights[0].length;
  const first = [];
  const second = [];
  for (let c = 0; c < n; c++) {
    first.push(c);
    second.push((m - 1) * n + c);
  }
  for (let r = 0; r < m; r++) {
    first.push(r * n);
    second.push(r * n + n - 1);
  }
  const a = climb(heights, first);
  const b = climb(heights, second);
  const out = [];
  for (let i = 0; i < m * n; i++) if (a[i] && b[i]) out.push([Math.floor(i / n), i % n]);
  return out;
}

function randomGrid(seed, m, n, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(rnd() * (hi + 1))));
}

/**
 * Heights rise toward the bottom-right corner, 2 per step plus a 0 or 1 bump, so every step up or
 * left goes strictly down. Every cell drains to the top-left ocean but only the bottom row and
 * right column reach the other: a search from each cell explores its whole top-left rectangle
 * before giving up, which is quadratic over the grid.
 */
function slope(seed, m, n) {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, (_, r) => Array.from({ length: n }, (_, c) => 2 * (r + c) + (rnd() < 0.5 ? 0 : 1)));
}

/**
 * A walled snake: full even rows joined by one bridge cell at alternating ends, heights rising
 * by 1 along the corridor from (0, 0), walls at height 0. The climb from the top-left ocean
 * follows the whole corridor, about 20,000 cells, so a recursive climb goes that deep.
 */
function walledSnake(side) {
  const g = Array.from({ length: side }, () => new Array(side).fill(0));
  let h = 1;
  for (let r = 0; r < side; r++) {
    if (r % 2 === 0) {
      for (let k = 0; k < side; k++) g[r][r % 4 === 0 ? k : side - 1 - k] = h++;
    } else if (r < side - 1) {
      g[r][r % 4 === 1 ? side - 1 : 0] = h++;
    }
  }
  return g;
}

/** A bowl: the border is a level rim and the inside drops toward the middle. */
function bowl(m, n) {
  return Array.from({ length: m }, (_, r) => Array.from({ length: n }, (_, c) => 50 - Math.min(r, c, m - 1 - r, n - 1 - c)));
}

const visible = [
  {
    args: [[[1, 2, 2, 3, 4], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]]],
    expected: [[0, 4], [1, 3], [1, 4], [2, 2], [3, 0], [3, 1], [4, 0]],
    note: 'The top-right and bottom-left corners touch both oceans; the middle peak drains both ways.',
  },
  { args: [[[7]]], expected: [[0, 0]], note: 'A single cell touches all four edges.' },
  { args: [[[3, 3], [3, 3]]], expected: [[0, 0], [0, 1], [1, 0], [1, 1]], note: 'Water flows between equal heights, so every cell reaches both oceans.' },
  { args: [[[1, 2, 3], [8, 9, 4], [7, 6, 5]]], expected: [[0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], note: 'The two low cells in the top-left corner drain only to the Pacific.' },
  { args: [[[5, 1, 5], [1, 0, 1], [5, 1, 5]]], expected: [[0, 2], [2, 0]], note: 'The low center is a sink: its water reaches no edge.' },
];

// Hidden tests: a single row and a single column (every cell touches both oceans), a bowl whose
// center drains nowhere, a non-square random grid with many ties, then full 200 x 200 grids: one
// level plain (a search from every cell floods all 40,000 cells each time), a slope that defeats
// early exits, the walled snake that breaks a recursive climb, and random grids.
const hiddenArgs = [
  [[[4, 9, 2, 2, 7, 1, 3]]],
  [Array.from({ length: MAX_SIDE }, (_, i) => [(i * 37) % 101])],
  [bowl(30, 40)],
  [randomGrid(419, 37, 61, 3)],
  [randomGrid(421, 137, MAX_SIDE, 1000)],
  [Array.from({ length: MAX_SIDE }, () => new Array(MAX_SIDE).fill(MAX_HEIGHT))],
  [slope(431, MAX_SIDE, MAX_SIDE)],
  [walledSnake(MAX_SIDE)],
  [randomGrid(433, MAX_SIDE, MAX_SIDE, MAX_HEIGHT)],
  [randomGrid(439, MAX_SIDE, MAX_SIDE, 4)],
];

export const problem = {
  id: 'two-ocean-flow',
  title: 'Two Ocean Flow',
  difficulty: 'Medium',
  topics: ['graphs'],
  patterns: ['Multi-source BFS', 'Reverse Search', 'Grid'],
  timeLimitMs: 2000,
  argNames: ['heights'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>An island is mapped as an <code>m x n</code> grid of integers <code>heights</code>, the
    height of each square cell. The Pacific ocean lies along the island's top and left edges, and
    the Atlantic ocean along its bottom and right edges.</p>
    <p>Rain on a cell flows to a neighboring cell up, down, left or right (not diagonally) when
    that neighbor's height is <strong>less than or equal to</strong> the current cell's. Water on
    a cell next to an ocean can flow straight into it.</p>
    <p>Return every cell <code>[r, c]</code> whose rain can reach both oceans, sorted by row and,
    within a row, by column.</p>
    <p>Note: on a 200 x 200 grid, a search from every cell is too slow, and a recursive search
    can go about 20,000 calls deep, which overflows the stack in Python and in the browser.</p>
  `,
  constraints: [
    '1 <= m, n <= 200',
    '0 <= heights[r][c] <= 10^5',
    'Output: [r, c] pairs sorted by row, then by column',
    'A search can follow a single corridor of about 20,000 cells, deeper than recursion can go (Python, browsers)',
    'Target complexity: O(m * n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `heights = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If you search from every cell for a path down to each ocean, how much work is repeated between neighboring cells?',
    'Instead of asking where water from a cell can go, what if you asked which cells can send water to a given ocean?',
    'Starting from an ocean edge, which neighbor moves are allowed if you walk the water path backwards?',
    'How would you combine the answer for the Pacific with the answer for the Atlantic?',
    'What happens to a recursive version when one rising corridor is 20,000 cells long?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Walk the water backwards. Start a breadth-first search from every cell on the Pacific edges
    and step to a neighbor only if it is at least as high; repeat from the Atlantic edges. The
    answer is the cells both searches reached, read row by row.</p>
    <h4>Why it works</h4>
    <p>Water moves from a cell to a neighbor that is not higher. Reversed, that is a step to a
    neighbor that is not lower. So a cell drains into an ocean exactly when a reversed path climbs
    from that ocean's edge to it, and each search finds all such cells. Scanning in row-major
    order yields the cells already sorted.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time and space: each search queues a cell at most once and checks four neighbors,
    and the scan is one pass.</p>
    <h4>Pitfall</h4>
    <p>Searching forward from every cell repeats work, up to O((m * n)^2) on a level plain. A
    recursive search can go about 20,000 calls deep along one corridor, so use a queue or an
    explicit stack. Equal heights do let water flow: use "not lower", not "higher".</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'pacificAtlantic',
    params: [{ name: 'heights', type: 'int[][]' }],
    returns: 'int[][]',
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
    let heights;
    try {
      heights = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter the grid as a JSON array of rows, for example [[1,2,2],[3,2,3],[2,4,5]].' };
    }
    if (!Array.isArray(heights) || heights.length < 1 || heights.length > MAX_SIDE) return { ok: false, error: 'The grid needs 1 to 200 rows.' };
    const n = Array.isArray(heights[0]) ? heights[0].length : 0;
    if (n < 1 || n > MAX_SIDE) return { ok: false, error: 'Each row needs 1 to 200 values.' };
    if (!heights.every((row) => Array.isArray(row) && row.length === n)) return { ok: false, error: 'All rows must have the same length.' };
    if (!heights.every((row) => row.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_HEIGHT))) return { ok: false, error: 'Heights must be integers from 0 to 10^5.' };
    return { ok: true, args: [heights] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n counts cells of a
  // square slope: every cell drains to one ocean only, so a search from each cell explores its
  // whole top-left rectangle and is quadratic, while the two border climbs stay linear. The
  // answer is only the bottom row and right column, so the output stays small. The ladder starts
  // at 512 cells so a per-cell search is measured on a few sizes before it is stopped.
  growth: {
    target: 'n',
    n: 'm * n',
    sizes: [512, 1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576],
    input: (n, seed) => {
      const side = Math.round(Math.sqrt(n));
      return [slope(seed, side, side)];
    },
  },
};

export default problem;

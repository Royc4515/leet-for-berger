/**
 * Problem: Rising Tide
 *
 * An n x n grid holds every elevation 0 .. n^2 - 1 once. At time t the water covers every cell of
 * elevation at most t, and you can swim between covered side neighbours. The answer is the least t
 * that joins the top-left and bottom-right corners: the smallest possible maximum elevation over a
 * path. That is Dijkstra on the "max" cost: always grow the reached region through its lowest
 * border cell, O(n^2 log n) with a min-heap.
 *
 * Limits are raised past the usual 50 to n = 300 (90,000 cells), so trying t = 0, 1, 2, ... with a
 * full search for each one (about 4 * 10^9 cell visits on the snake and random cases) times out.
 * Targeted mistakes: forgetting that the start and end cells' own elevations count (both corner
 * cases), shortest path by steps instead of by height, diagonal moves, and summing elevations.
 */

import { mulberry32 } from '../../engine/rng.js';
import { shuffle } from '../../engine/growth-inputs.js';

const MAX_N = 300;

/**
 * Reference: best-first search from the top-left corner, always taking the lowest cell on the
 * border of the reached region. Elevations are distinct, so an elevation names its cell and the
 * heap can hold elevations alone.
 * @param {number[][]} grid
 * @returns {number}
 */
export function reference(grid) {
  const n = grid.length;
  const total = n * n;
  const pos = new Int32Array(total);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pos[grid[i][j]] = i * n + j;
  const seen = new Uint8Array(total);
  const heap = [grid[0][0]];
  seen[0] = 1;
  const push = (v) => {
    let i = heap.length;
    heap.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p] <= v) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = v;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    const size = heap.length;
    if (size) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= size) break;
        if (c + 1 < size && heap[c + 1] < heap[c]) c++;
        if (heap[c] >= last) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  let answer = 0;
  for (;;) {
    const v = pop();
    if (v > answer) answer = v;
    const at = pos[v];
    if (at === total - 1) return answer;
    const i = (at / n) | 0;
    const j = at - i * n;
    if (i > 0 && !seen[at - n]) { seen[at - n] = 1; push(grid[i - 1][j]); }
    if (i + 1 < n && !seen[at + n]) { seen[at + n] = 1; push(grid[i + 1][j]); }
    if (j > 0 && !seen[at - 1]) { seen[at - 1] = 1; push(grid[i][j - 1]); }
    if (j + 1 < n && !seen[at + 1]) { seen[at + 1] = 1; push(grid[i][j + 1]); }
  }
}

/** Grid rows from a flat array of n * n values. */
function toRows(flat, n) {
  return Array.from({ length: n }, (_, i) => flat.slice(i * n, i * n + n));
}

/** A random permutation of 0 .. n^2 - 1 laid out as an n x n grid. */
function randomGrid(seed, n) {
  const rnd = mulberry32(seed);
  return toRows(shuffle(Array.from({ length: n * n }, (_, i) => i), rnd), n);
}

/**
 * A random grid whose bottom-right corner holds the largest elevation (or the top-left one, when
 * `atStart`), so the answer is that corner's own value: n^2 - 1.
 */
function cornerMax(seed, n, atStart) {
  const g = randomGrid(seed, n);
  const target = n * n - 1;
  const [ci, cj] = atStart ? [0, 0] : [n - 1, n - 1];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (g[i][j] === target) {
        g[i][j] = g[ci][cj];
        g[ci][cj] = target;
        return g;
      }
    }
  }
  return g;
}

/**
 * A one-cell-wide snake of low elevations from corner to corner: full rows 0, 2, 4, ... joined at
 * alternating ends, then down the last column. The corners hold 0 and 1 and the snake's inner cells
 * 2 .. L - 1 in walking order; every other cell is a random higher value. Nothing but the whole
 * snake connects the corners, so the answer is L - 1 (about n^2 / 2), and stepping t up one at a
 * time from the corners' values runs tens of thousands of full searches.
 */
function snake(seed, n) {
  const rnd = mulberry32(seed);
  // The last full row must run left to right so it ends in the last column: rows 0, 4, 8, ... do.
  let lastRow = 0;
  while (lastRow + 4 <= n - 3) lastRow += 4;
  const path = [];
  for (let r = 0; r <= lastRow; r += 2) {
    const ltr = r % 4 === 0;
    for (let k = 0; k < n; k++) path.push(r * n + (ltr ? k : n - 1 - k));
    if (r < lastRow) path.push((r + 1) * n + (ltr ? n - 1 : 0));
  }
  for (let r = lastRow + 1; r < n; r++) path.push(r * n + n - 1);
  const flat = new Array(n * n).fill(-1);
  flat[path[0]] = 0;
  flat[path[path.length - 1]] = 1;
  for (let k = 1; k < path.length - 1; k++) flat[path[k]] = k + 1;
  const rest = shuffle(Array.from({ length: n * n - path.length }, (_, i) => path.length + i), rnd);
  let next = 0;
  for (let c = 0; c < n * n; c++) if (flat[c] === -1) flat[c] = rest[next++];
  return toRows(flat, n);
}

const visible = [
  { args: [[[0, 3], [2, 1]]], expected: 2, note: 'At time 2 the cell below the start is covered, and from there the bottom-right cell (elevation 1) is reachable.' },
  { args: [[[0, 1, 2, 3, 4], [24, 23, 22, 21, 5], [12, 13, 14, 15, 16], [11, 17, 18, 19, 20], [10, 9, 8, 7, 6]]], expected: 16, note: 'Along the top row, down to 16, back left along row 2, then down the left side and along the bottom row: the highest cell is 16. Going straight down from 16 would cross 20.' },
  { args: [[[3, 0], [1, 2]]], expected: 3, note: 'You start on elevation 3, so nothing happens before time 3.' },
  { args: [[[0]]], expected: 0, note: 'Start and end are the same cell.' },
  { args: [[[0, 1, 2], [5, 4, 3], [6, 7, 8]]], expected: 8, note: 'The end cell has the highest elevation, so the answer is its own value.' },
];

// Hidden tests: a 2 x 2 where the direct-looking neighbour is high, the start as the highest cell
// on a 3 x 3, a grid where the step-shortest route is not the lowest, small and medium random
// grids, a medium snake, then four at the 300 x 300 maximum: the low snake (answer about 45,000),
// a random permutation (answer about 0.85 * n^2), and the largest elevation on each corner.
const hiddenArgs = [
  [[[0, 2], [3, 1]]],
  [[[8, 1, 2], [3, 4, 5], [6, 7, 0]]],
  [[[0, 9, 10, 11], [1, 15, 14, 12], [2, 3, 4, 13], [8, 7, 5, 6]]],
  [randomGrid(23, 7)],
  [randomGrid(29, 60)],
  [snake(31, 41)],
  [snake(37, MAX_N)],
  [randomGrid(41, MAX_N)],
  [cornerMax(43, MAX_N, false)],
  [cornerMax(47, MAX_N, true)],
];

export const problem = {
  id: 'rising-tide',
  title: 'Rising Tide',
  difficulty: 'Hard',
  topics: ['graphs'],
  patterns: ["Dijkstra's Algorithm", 'Heap', 'Grid', 'Minimax Path'],
  timeLimitMs: 4000,
  argNames: ['grid'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given an <code>n x n</code> grid of elevations. Every value from <code>0</code> to
    <code>n^2 - 1</code> appears exactly once.</p>
    <p>Water starts rising at time <code>0</code>: at time <code>t</code>, every cell with elevation
    at most <code>t</code> is under water. A swimmer can move between two cells that share a side
    (up, down, left or right, not diagonally) when both are under water. Swimming itself takes no
    time.</p>
    <p>You start at the top-left cell <code>(0, 0)</code>. Return the smallest time <code>t</code> at
    which you can reach the bottom-right cell <code>(n - 1, n - 1)</code>.</p>
  `,
  constraints: [
    '1 <= n <= 300 (raised from LeetCode\'s 50)',
    'grid is n x n and holds each of 0 .. n^2 - 1 exactly once',
    'Target complexity: O(n^2 log n) (trying every t with a full search is O(n^4) and times out)',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `grid = ${JSON.stringify(t.args[0])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'For one fixed route from corner to corner, at what time does it become usable?',
    'So what quantity over all routes are you minimizing: a sum, or something else?',
    'If you can reach a set of cells, which unreached cell should the water open up next?',
    'How does that compare to Dijkstra, and what replaces "distance plus edge weight"?',
    'Trying t = 0, 1, 2, ... works on small grids. How many tries can 90,000 cells need, and how could you avoid trying them all?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>A route becomes usable at the highest elevation on it, the two corners included. So the answer
    is the smallest possible maximum over all routes. Grow the reached region from <code>(0, 0)</code>,
    always adding the lowest cell on its border (a min-heap), and keep the largest elevation added so
    far. When the bottom-right cell is added, that maximum is the answer.</p>
    <h4>Why it works</h4>
    <p>This is Dijkstra with "max" in place of "plus". When the lowest border cell has elevation
    <code>h</code>, every other way out of the region passes a cell at least as high, so no route can
    reach a new cell with a smaller maximum. The running maximum is therefore the earliest time each
    added cell can be reached.</p>
    <h4>Complexity</h4>
    <p>O(n^2 log n) time: each of the n^2 cells enters the heap once. O(n^2) space. Binary search on
    <code>t</code> with a flood fill per guess has the same bound; union-find, adding cells in elevation
    order, is close to O(n^2).</p>
    <h4>Pitfall</h4>
    <p>The start and end cells' own elevations count: you cannot leave <code>(0, 0)</code> before time
    <code>grid[0][0]</code>. Trying every <code>t</code> with a fresh search is O(n^4), about
    4 * 10^9 steps at n = 300.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'swimInWater',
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
      return { ok: false, error: 'Enter the grid as a JSON array of rows, for example [[0,3],[2,1]].' };
    }
    if (!Array.isArray(grid) || grid.length < 1 || grid.length > MAX_N) return { ok: false, error: 'The grid needs 1 to 300 rows.' };
    const n = grid.length;
    if (!grid.every((row) => Array.isArray(row) && row.length === n)) return { ok: false, error: 'The grid must be square: n rows of n values.' };
    const seen = new Uint8Array(n * n);
    for (const row of grid) {
      for (const v of row) {
        if (!Number.isInteger(v) || v < 0 || v >= n * n || seen[v]) return { ok: false, error: 'The grid must hold each of 0 .. n^2 - 1 exactly once.' };
        seen[v] = 1;
      }
    }
    return { ok: true, args: [grid] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // A square random permutation of n cells: the search settles most of the cells before it reaches
  // the far corner, each through one heap push and pop.
  growth: {
    target: 'n log n',
    n: 'grid.length * grid.length (cells)',
    sizes: [8100, 16384, 32400, 65536, 131044, 262144],
    input: (n, seed) => [randomGrid(seed, Math.round(Math.sqrt(n)))],
  },
};

export default problem;

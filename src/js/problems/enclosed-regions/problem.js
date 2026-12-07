/**
 * Problem: Enclosed Regions
 *
 * Flip every 'O' cell that cannot reach the board's edge through 'O' cells to 'X'. Asking each
 * 'O' "can I reach the edge?" repeats the same search from every cell, O((m * n)^2) on a large
 * enclosed region. Turning the question around makes it linear: flood from the 'O' cells on the
 * border, mark everything that flood reaches as safe, and flip the rest. Each cell is visited once.
 *
 * The classic version edits the board in place and returns nothing. The judge cannot check a void
 * function, so here the function returns the edited board (one string per row), and the statement
 * says so. Rows are strings because shipped grid problems (Island Count) use string[] for a
 * character grid.
 *
 * The other trap is depth. A recursive flood follows one corridor, and the snake and the spiral in
 * the hidden tests are single corridors of about 20,000 cells joined to the border at one cell,
 * which overflows Python's stack (and can overflow a browser's). The reference and solutions use an
 * explicit queue or stack.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_SIDE = 200;

/**
 * Reference: breadth-first flood from the border 'O' cells, then one pass that flips the rest.
 * @param {string[]} board
 * @returns {string[]}
 */
export function reference(board) {
  const m = board.length;
  const n = board[0].length;
  const safe = new Uint8Array(m * n);
  const queue = new Int32Array(m * n);
  let tail = 0;
  const seed = (r, c) => {
    if (board[r][c] !== 'O' || safe[r * n + c]) return;
    safe[r * n + c] = 1;
    queue[tail++] = r * n + c;
  };
  for (let r = 0; r < m; r++) {
    seed(r, 0);
    seed(r, n - 1);
  }
  for (let c = 0; c < n; c++) {
    seed(0, c);
    seed(m - 1, c);
  }
  for (let head = 0; head < tail; head++) {
    const cell = queue[head];
    const r = Math.floor(cell / n);
    const c = cell % n;
    for (const [x, y] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (x < 0 || x >= m || y < 0 || y >= n || board[x][y] !== 'O' || safe[x * n + y]) continue;
      safe[x * n + y] = 1;
      queue[tail++] = x * n + y;
    }
  }
  // One join per row: appending a character at a time builds a chain of string pieces that is
  // slower than linear on large boards.
  const out = [];
  const chars = new Array(n);
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) chars[c] = board[r][c] === 'O' && !safe[r * n + c] ? 'X' : board[r][c];
    out.push(chars.join(''));
  }
  return out;
}

/** Seeded random board where each cell is 'O' with probability `density`. */
function randomBoard(seed, m, n, density) {
  const rnd = mulberry32(seed);
  return Array.from({ length: m }, () => Array.from({ length: n }, () => (rnd() < density ? 'O' : 'X')).join(''));
}

/**
 * A frame of 'X' around an interior of 'O'. With `opening`, one border cell is 'O' and touches
 * the interior, so the whole interior is safe; without it, the whole interior flips. Either way a
 * search from each interior cell explores up to the whole interior: quadratic.
 */
function framedBoard(side, opening) {
  const rows = Array.from({ length: side }, (_, r) =>
    r === 0 || r === side - 1 ? 'X'.repeat(side) : 'X' + 'O'.repeat(side - 2) + 'X',
  );
  if (opening) rows[side - 1] = 'X'.repeat(side >> 1) + 'O' + 'X'.repeat(side - (side >> 1) - 1);
  return rows;
}

/**
 * Concentric square rings alternating 'O' (outermost) and 'X'. Only the outer ring touches the
 * border; every inner 'O' ring is walled off by an 'X' ring and flips.
 */
function ringsBoard(side) {
  return Array.from({ length: side }, (_, r) =>
    Array.from({ length: side }, (_, c) => (Math.min(r, c, side - 1 - r, side - 1 - c) % 2 === 0 ? 'O' : 'X')).join(''),
  );
}

/**
 * A snake of 'O' inside an 'X' frame: full interior rows on odd row indices joined by a single
 * cell at alternating ends, reaching the border only through one cell at the top. The whole snake
 * stays, but a flood from the border must follow its about 20,000-cell corridor.
 */
function snakeBoard(side) {
  const rows = Array.from({ length: side }, () => Array(side).fill('X'));
  for (let r = 1; r < side - 1; r++) {
    if (r % 2 === 1) for (let c = 1; c < side - 1; c++) rows[r][c] = 'O';
    else rows[r][r % 4 === 2 ? side - 2 : 1] = 'O';
  }
  // The bridge rows can leave a dead end next to the bottom frame; that is still inside the frame.
  rows[0][1] = 'O';
  return rows.map((row) => row.join(''));
}

/**
 * A spiral corridor of 'O' one cell wide with 'X' walls, entering from the top border at (0, 1)
 * and winding inward to the center. A turtle walks forward while the cell after next is not
 * already corridor (so a wall stays between laps) and turns right otherwise.
 */
function spiralBoard(side) {
  const g = Array.from({ length: side }, () => Array(side).fill('X'));
  const inside = (r, c) => r >= 1 && r <= side - 2 && c >= 1 && c <= side - 2;
  const isO = (r, c) => inside(r, c) && g[r][c] === 'O';
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const canStep = (r, c, d) => {
    const [dr, dc] = dirs[d];
    const nr = r + dr;
    const nc = c + dc;
    return inside(nr, nc) && g[nr][nc] === 'X' && !isO(nr + dr, nc + dc);
  };
  let r = 1;
  let c = 1;
  let d = 0;
  g[0][1] = 'O';
  g[r][c] = 'O';
  for (;;) {
    if (!canStep(r, c, d)) {
      d = (d + 1) % 4;
      if (!canStep(r, c, d)) break;
    }
    r += dirs[d][0];
    c += dirs[d][1];
    g[r][c] = 'O';
  }
  return g.map((row) => row.join(''));
}

const visible = [
  {
    args: [['XXXX', 'XOOX', 'XXOX', 'XOXX']],
    expected: ['XXXX', 'XXXX', 'XXXX', 'XOXX'],
    note: "The middle region is walled in and flips. The 'O' in the bottom row is on the edge and stays.",
  },
  { args: [['X']], expected: ['X'], note: 'A single cell.' },
  { args: [['OOO', 'OXO', 'OOO']], expected: ['OOO', 'OXO', 'OOO'], note: "Every 'O' is on the edge, so nothing changes." },
  {
    args: [['XXXXX', 'XOXOX', 'XXOXX', 'XOXOX', 'XXXXX']],
    expected: ['XXXXX', 'XXXXX', 'XXXXX', 'XXXXX', 'XXXXX'],
    note: 'Diagonal contact does not connect cells: each inner cell is its own enclosed region.',
  },
  {
    args: [['XXXXX', 'XOOOX', 'XOXOX', 'XOOOX', 'XXOXX']],
    expected: ['XXXXX', 'XOOOX', 'XOXOX', 'XOOOX', 'XXOXX'],
    note: 'One opening at the bottom edge keeps the whole ring.',
  },
];

// Hidden tests: one 'O' cell, a single column (every cell is on the edge), one enclosed cell, a
// region that touches an edge 'O' only diagonally (must flip), a non-square random board, and five
// 200 x 200 boards: concentric rings, a fully enclosed interior and the same interior with one
// opening (a search per cell is quadratic on both), the snake and the spiral (deep corridors).
const hiddenArgs = [
  [['O']],
  [['X', 'O', 'O', 'X']],
  [['XXX', 'XOX', 'XXX']],
  [['XXXX', 'XOXX', 'XXOX', 'XXXO']],
  [randomBoard(29, 60, 150, 0.6)],
  [ringsBoard(MAX_SIDE)],
  [framedBoard(MAX_SIDE, false)],
  [framedBoard(MAX_SIDE, true)],
  [snakeBoard(MAX_SIDE)],
  [spiralBoard(MAX_SIDE)],
];

export const problem = {
  id: 'enclosed-regions',
  title: 'Enclosed Regions',
  difficulty: 'Medium',
  topics: ['graphs'],
  patterns: ['Flood Fill', 'BFS / DFS', 'Grid'],
  timeLimitMs: 3000,
  argNames: ['board'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A board is given as an array of strings <code>board</code>, one string per row, where each
    cell is <code>'X'</code> or <code>'O'</code>. Two <code>'O'</code> cells are connected when you
    can walk from one to the other stepping only up, down, left or right through <code>'O'</code>
    cells. Diagonal contact does not connect cells.</p>
    <p>A region of connected <code>'O'</code> cells is <strong>enclosed</strong> when none of its
    cells lies on the board's edge (first or last row, first or last column). Replace every
    <code>'O'</code> of every enclosed region with <code>'X'</code>, leave every other cell as it
    is, and <strong>return the resulting board</strong> in the same form, one string per row.</p>
    <p>Note: on a 200 x 200 board, searching from every cell is too slow, and a recursive search
    can go about 20,000 calls deep, which overflows the stack in Python and in the browser.</p>
  `,
  constraints: [
    '1 <= board.length, board[i].length <= 200',
    'All rows have the same length',
    "board[i][j] is 'X' or 'O'",
    'Return the edited board; the classic version edits in place and returns nothing',
    'A search can follow a single corridor of about 20,000 cells, deeper than recursion can go (Python, browsers)',
    'Target complexity: O(m * n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `board = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    "What does an 'O' region that survives have that an enclosed one does not?",
    "Instead of asking each 'O' whether it can reach the edge, where could a single search start?",
    'If you mark every cell that search reaches, what is left to flip?',
    'What happens to a recursive search when one corridor winds through 20,000 cells?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Turn the question around. Put every <code>'O'</code> on the board's edge in a queue and
    flood from them through <code>'O'</code> cells, marking each cell reached as safe. Then build
    the answer row by row: an <code>'O'</code> that is not safe becomes <code>'X'</code>.</p>
    <h4>Why it works</h4>
    <p>A region survives exactly when one of its cells is on the edge. The flood starts from all
    edge <code>'O'</code> cells and reaches every <code>'O'</code> connected to them, which is
    every cell of every surviving region and nothing else. Whatever it misses is enclosed.</p>
    <h4>Complexity</h4>
    <p>O(m * n) time and space: each cell enters the queue at most once and looks at 4
    neighbours, and the safe marks take one flag per cell.</p>
    <h4>Pitfall</h4>
    <p>Searching from each interior <code>'O'</code> to see whether it reaches the edge repeats
    the same work: on a 200 x 200 enclosed block that is 40,000 searches of up to 40,000 cells.
    A recursive flood is linear but fails on depth: the snake and spiral boards are corridors of
    about 20,000 cells. Use your own queue or stack, and mark a cell when you push it.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'fillEnclosed',
    params: [{ name: 'board', type: 'string[]' }],
    returns: 'string[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: board as a JSON array of strings.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let board;
    try {
      board = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter board as a JSON array of strings, for example ["XXX","XOX","XXX"].' };
    }
    if (!Array.isArray(board) || board.length < 1 || board.length > MAX_SIDE) return { ok: false, error: 'board must have 1 to 200 rows.' };
    if (!board.every((row) => typeof row === 'string')) return { ok: false, error: 'Every row must be a string.' };
    const cols = board[0].length;
    if (cols < 1 || cols > MAX_SIDE || !board.every((row) => row.length === cols)) return { ok: false, error: 'Rows must all have the same length, 1 to 200.' };
    if (!board.every((row) => /^[XO]+$/.test(row))) return { ok: false, error: "Rows may contain only 'X' and 'O'." };
    return { ok: true, args: [board] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n counts cells of a
  // square board. A fully enclosed interior is the worst case for the naive search: every interior
  // cell's own search floods the whole interior before giving up, so it is quadratic, while the
  // border flood touches only the frame and the final pass is linear. The output is the board
  // itself, so it stays linear. The ladder starts at 512 cells so a per-cell search is measured on
  // a few sizes before it is stopped.
  growth: {
    target: 'n',
    n: 'm * n',
    sizes: [512, 1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576],
    // The worst case is one fixed shape per size, so the seed is not needed.
    input: (n) => [framedBoard(Math.round(Math.sqrt(n)), false)],
  },
};

export default problem;

/**
 * Problem: Queen Boards
 *
 * Every way to place n queens on an n x n board so that no two share a row, a column or a
 * diagonal. The canonical constraint search: one queen per row, and a column is only tried when
 * no earlier queen covers it, so dead branches are cut the moment they appear. The answer can
 * hold hundreds of boards (352 at n = 9), so the time is bound by the search and the output, not
 * by n alone.
 *
 * The output order is fixed so judging is exact: boards sorted by the column of the queen in
 * row 0, then row 1, and so on (lexicographic on the list of columns). A row-by-row search that
 * tries columns from left to right produces exactly this order.
 *
 * n only takes 9 values, so a few of the 15 cases repeat an n; each distinct n from 1 to 9 is
 * covered, and n = 9 (the largest answer) appears twice.
 */

const MAX_N = 9;

/**
 * Reference: row-by-row search with column and diagonal occupancy flags.
 * @param {number} n board size
 * @returns {string[][]}
 */
export function reference(n) {
  const out = [];
  const cols = [];
  const usedCol = new Array(n).fill(false);
  // r + c is constant along one diagonal direction, r - c + n - 1 along the other.
  const usedDiag = new Array(2 * n).fill(false);
  const usedAnti = new Array(2 * n).fill(false);
  const place = (r) => {
    if (r === n) {
      out.push(cols.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - 1 - c)));
      return;
    }
    for (let c = 0; c < n; c++) {
      if (usedCol[c] || usedDiag[r + c] || usedAnti[r - c + n - 1]) continue;
      usedCol[c] = usedDiag[r + c] = usedAnti[r - c + n - 1] = true;
      cols.push(c);
      place(r + 1);
      cols.pop();
      usedCol[c] = usedDiag[r + c] = usedAnti[r - c + n - 1] = false;
    }
  };
  place(0);
  return out;
}

const visible = [
  {
    args: [4],
    expected: [
      ['.Q..', '...Q', 'Q...', '..Q.'],
      ['..Q.', 'Q...', '...Q', '.Q..'],
    ],
    note: 'Two boards. The one whose first-row queen sits in column 1 comes before the one with column 2.',
  },
  { args: [1], expected: [['Q']], note: 'One queen on a 1 x 1 board attacks nothing.' },
  { args: [3], expected: [], note: 'No placement works on a 3 x 3 board, so the list is empty.' },
  { args: [2], expected: [], note: 'Two queens on a 2 x 2 board always share a row, a column or a diagonal.' },
  { args: [5], expected: reference(5), note: 'Ten boards, ordered by the queen columns from the top row down.' },
];

// Hidden tests: every n the constraints allow, so the empty answers (2, 3) and the single board
// (1) are checked again with the visible results hidden, and the two largest answers (n = 8 with
// 92 boards, n = 9 with 352) catch a wrong order or a missed diagonal that small boards hide.
const hiddenArgs = [[1], [2], [3], [4], [5], [6], [7], [8], [MAX_N], [MAX_N]];

export const problem = {
  id: 'queen-boards',
  title: 'Queen Boards',
  difficulty: 'Hard',
  topics: ['arrays-strings'],
  patterns: ['Backtracking'],
  timeLimitMs: 3000,
  argNames: ['n'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A queen attacks every square in its row, its column and both of its diagonals. Given an
    integer <code>n</code>, return every way to place <code>n</code> queens on an
    <code>n x n</code> board so that no two queens attack each other.</p>
    <p>Write each board as <code>n</code> strings, one per row from the top, where
    <code>'Q'</code> is a queen and <code>'.'</code> is an empty square.</p>
    <p>The order is fixed: compare two boards by the column of the queen in the top row, then,
    if those are equal, in the second row, and so on, and list the boards from smallest to
    largest. If no placement exists, return an empty list.</p>
  `,
  constraints: [
    '1 <= n <= 9',
    'Boards ordered by the queen column in row 0, then row 1, and so on (smallest first)',
    'Target complexity: O(n!) time in the worst case, the search with pruning; the output alone holds up to 352 boards of n^2 squares',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `n = ${t.args[0]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Every row holds exactly one queen. What does that let you decide one step at a time?',
    'When you are about to place a queen in some row, which earlier queens could attack that square, and how?',
    'All squares on one diagonal share something about their row and column. Is it the sum, or the difference?',
    'How can you check a square in constant time instead of scanning every queen placed so far?',
    'If you try columns from left to right in each row, in what order do the finished boards appear?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Place one queen per row, top to bottom. In each row try the columns from left to right,
    skip any column or diagonal already covered, place the queen, recurse into the next row, then
    remove it and try the next column. When every row has a queen, record the board.</p>
    <h4>Why it works</h4>
    <p>A valid board has exactly one queen in each row, so choosing a column per row describes
    every candidate exactly once. Skipping attacked squares only cuts branches that can never
    become valid. Squares on one diagonal share <code>row + col</code>, on the other
    <code>row - col</code>, so three boolean arrays answer each check in O(1). Trying columns in
    increasing order at every depth emits the boards in the required order.</p>
    <h4>Complexity</h4>
    <p>O(n!) time in the worst case: row r has at most n - r free columns. The answer itself can
    hold 352 boards of n^2 characters at n = 9, so the output also bounds the work. O(n) extra
    space for the flags and the recursion, beyond the output.</p>
    <h4>Pitfall</h4>
    <p>The anti-diagonal index <code>row - col</code> is negative for half the squares; shift it
    by <code>n - 1</code>. And build each row string when a board is recorded, not a reference to
    a working grid that the search keeps changing.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'solveNQueens',
    params: [{ name: 'n', type: 'int' }],
    returns: 'string[][]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: n as a plain integer.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const text = raw.trim();
    if (!/^-?\d+$/.test(text)) return { ok: false, error: 'Enter n as a whole number, for example 4.' };
    const n = Number(text);
    if (n < 1 || n > MAX_N) return { ok: false, error: 'n must be from 1 to 9.' };
    return { ok: true, args: [n] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
};

export default problem;

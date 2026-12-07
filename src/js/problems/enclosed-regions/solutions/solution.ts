// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0130.Surrounded%20Regions/Solution.ts
// O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
// interior 'O'. An explicit stack, because one corridor can be ~20,000 cells deep, more than a
// worker's call stack allows. Rows are immutable strings, so the edited board is built and
// returned rather than changed in place.
function fillEnclosed(board: string[]): string[] {
  const m = board.length;
  const n = board[0].length;
  const safe = new Uint8Array(m * n);
  const stack: number[] = [];
  const mark = (i: number, j: number): void => {
    // Mark on push, not on pop, so no cell enters the stack twice.
    if (board[i][j] === 'O' && !safe[i * n + j]) {
      safe[i * n + j] = 1;
      stack.push(i * n + j);
    }
  };
  for (let i = 0; i < m; i++) {
    mark(i, 0);
    mark(i, n - 1);
  }
  for (let j = 0; j < n; j++) {
    mark(0, j);
    mark(m - 1, j);
  }
  const dirs = [-1, 0, 1, 0, -1];
  while (stack.length) {
    const cell = stack.pop()!;
    const r = Math.floor(cell / n);
    const c = cell % n;
    for (let k = 0; k < 4; k++) {
      const x = r + dirs[k];
      const y = c + dirs[k + 1];
      if (x >= 0 && x < m && y >= 0 && y < n) mark(x, y);
    }
  }
  // Whatever the edge flood missed is enclosed. Rows are built from a character array and
  // joined once: appending one character at a time makes a chain of string pieces per row,
  // which costs more than linear time on large boards.
  const ans: string[] = [];
  const chars: string[] = new Array(n);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) chars[j] = board[i][j] === 'O' && !safe[i * n + j] ? 'X' : board[i][j];
    ans.push(chars.join(''));
  }
  return ans;
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.ts
// O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
// queen covers it. Trying columns left to right emits the boards in the required order.
function solveNQueens(n: number): string[][] {
  const col: boolean[] = Array(n).fill(false);
  // r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
  const dg: boolean[] = Array(n << 1).fill(false);
  const udg: boolean[] = Array(n << 1).fill(false);
  const ans: string[][] = [];
  const t: string[][] = Array.from({ length: n }, () => Array(n).fill('.'));
  const dfs = (i: number): void => {
    if (i === n) {
      // Join the rows now: t keeps changing as the search goes on.
      ans.push(t.map((row) => row.join('')));
      return;
    }
    for (let j = 0; j < n; ++j) {
      if (col[j] || dg[i + j] || udg[n - i + j]) continue;
      t[i][j] = 'Q';
      col[j] = dg[i + j] = udg[n - i + j] = true;
      dfs(i + 1);
      col[j] = dg[i + j] = udg[n - i + j] = false;
      t[i][j] = '.';
    }
  };
  dfs(0);
  return ans;
}

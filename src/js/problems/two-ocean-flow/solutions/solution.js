/**
 * O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
 * neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
 * @param {number[][]} heights
 * @return {number[][]}
 */
function pacificAtlantic(heights) {
  const m = heights.length;
  const n = heights[0].length;
  const climb = (starts) => {
    const seen = new Uint8Array(m * n);
    // Each cell is queued at most once (marked on push), so m * n slots are enough.
    const queue = new Int32Array(m * n);
    let tail = 0;
    for (const s of starts) {
      if (!seen[s]) {
        seen[s] = 1;
        queue[tail++] = s;
      }
    }
    for (let head = 0; head < tail; head++) {
      const cell = queue[head];
      const r = Math.floor(cell / n);
      const c = cell % n;
      const h = heights[r][c];
      if (r > 0 && !seen[cell - n] && heights[r - 1][c] >= h) (seen[cell - n] = 1), (queue[tail++] = cell - n);
      if (r < m - 1 && !seen[cell + n] && heights[r + 1][c] >= h) (seen[cell + n] = 1), (queue[tail++] = cell + n);
      if (c > 0 && !seen[cell - 1] && heights[r][c - 1] >= h) (seen[cell - 1] = 1), (queue[tail++] = cell - 1);
      if (c < n - 1 && !seen[cell + 1] && heights[r][c + 1] >= h) (seen[cell + 1] = 1), (queue[tail++] = cell + 1);
    }
    return seen;
  };
  const pacific = [];
  const atlantic = [];
  for (let c = 0; c < n; c++) {
    pacific.push(c);
    atlantic.push((m - 1) * n + c);
  }
  for (let r = 0; r < m; r++) {
    pacific.push(r * n);
    atlantic.push(r * n + n - 1);
  }
  const a = climb(pacific);
  const b = climb(atlantic);
  // A row-major scan yields the cells already sorted by row, then column.
  const out = [];
  for (let i = 0; i < m * n; i++) if (a[i] && b[i]) out.push([Math.floor(i / n), i % n]);
  return out;
}

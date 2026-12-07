// O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the top-left
// corner, always through its lowest border cell. The highest elevation taken so far is the
// earliest time the newest cell can be reached.
function swimInWater(grid: number[][]): number {
  const n = grid.length;
  const total = n * n;
  // Elevations are distinct, so an elevation names its cell: the heap holds plain numbers.
  const pos = new Int32Array(total);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pos[grid[i][j]] = i * n + j;
  const seen = new Uint8Array(total);
  seen[0] = 1;
  const heap: number[] = [grid[0][0]];
  const push = (v: number): void => {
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
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    const size = heap.length;
    if (size) {
      let i = 0;
      while (true) {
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
  // A cell is marked when pushed, not when popped: its key is its own elevation, which never
  // improves, so one heap entry per cell is enough.
  const visit = (at: number, v: number): void => {
    if (!seen[at]) {
      seen[at] = 1;
      push(v);
    }
  };
  let answer = 0;
  while (true) {
    const v = pop();
    answer = Math.max(answer, v);
    const at = pos[v];
    if (at === total - 1) return answer;
    const i = (at / n) | 0;
    const j = at - i * n;
    if (i > 0) visit(at - n, grid[i - 1][j]);
    if (i + 1 < n) visit(at + n, grid[i + 1][j]);
    if (j > 0) visit(at - 1, grid[i][j - 1]);
    if (j + 1 < n) visit(at + 1, grid[i][j + 1]);
  }
}

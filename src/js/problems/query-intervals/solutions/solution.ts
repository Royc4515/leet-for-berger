// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1851.Minimum%20Interval%20to%20Include%20Each%20Query/Solution.ts
// O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
// interval that has started in a min-heap keyed by size.
// TypeScript has no built-in heap, so this one holds interval indexes in a plain array.
function minInterval(intervals: number[][], queries: number[]): number[] {
  const byLeft = [...intervals].sort((a, b) => a[0] - b[0]);
  const n = byLeft.length;
  // Both ends are inclusive, hence the + 1.
  const size = Int32Array.from(byLeft, (r) => r[1] - r[0] + 1);
  const right = Int32Array.from(byLeft, (r) => r[1]);
  const order = queries.map((_, j) => j).sort((a, b) => queries[a] - queries[b]);
  const answer: number[] = new Array(queries.length).fill(-1);
  const heap: number[] = [];
  const swap = (a: number, b: number): void => {
    const t = heap[a];
    heap[a] = heap[b];
    heap[b] = t;
  };
  const push = (v: number): void => {
    let i = heap.push(v) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (size[heap[parent]] <= size[heap[i]]) break;
      swap(parent, i);
      i = parent;
    }
  };
  const pop = (): void => {
    const last = heap.pop() as number;
    if (heap.length === 0) return;
    heap[0] = last;
    let i = 0;
    for (;;) {
      let smallest = i;
      const left = 2 * i + 1;
      const rightChild = left + 1;
      if (left < heap.length && size[heap[left]] < size[heap[smallest]]) smallest = left;
      if (rightChild < heap.length && size[heap[rightChild]] < size[heap[smallest]]) smallest = rightChild;
      if (smallest === i) break;
      swap(smallest, i);
      i = smallest;
    }
  };
  let i = 0;
  for (const j of order) {
    const x = queries[j];
    while (i < n && byLeft[i][0] <= x) push(i++);
    // An interval that ended before x also ended before every later (larger) query.
    while (heap.length > 0 && right[heap[0]] < x) pop();
    if (heap.length > 0) answer[j] = size[heap[0]];
  }
  return answer;
}

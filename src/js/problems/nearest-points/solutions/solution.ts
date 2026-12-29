// O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
function kClosest(points: number[][], k: number): number[][] {
  // Squared distance, then x, then y: a strict order, so ties at the cut-off follow the rule.
  const cmp = (a: number[], b: number[]): number =>
    a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]) || a[0] - b[0] || a[1] - b[1];
  const heap: number[][] = [];
  const siftUp = (i: number): void => {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (cmp(heap[i], heap[parent]) <= 0) break;
      [heap[i], heap[parent]] = [heap[parent], heap[i]];
      i = parent;
    }
  };
  const siftDown = (i: number): void => {
    for (;;) {
      let top = i;
      const l = 2 * i + 1;
      const r = l + 1;
      if (l < heap.length && cmp(heap[l], heap[top]) > 0) top = l;
      if (r < heap.length && cmp(heap[r], heap[top]) > 0) top = r;
      if (top === i) return;
      [heap[i], heap[top]] = [heap[top], heap[i]];
      i = top;
    }
  };
  for (const p of points) {
    if (heap.length < k) {
      heap.push(p);
      siftUp(heap.length - 1);
    } else if (cmp(p, heap[0]) < 0) {
      // Only a point that ranks ahead of the worst kept one can enter the answer.
      heap[0] = p;
      siftDown(0);
    }
  }
  // The heap is in heap order, not answer order: one final sort of k points.
  return heap.sort(cmp);
}

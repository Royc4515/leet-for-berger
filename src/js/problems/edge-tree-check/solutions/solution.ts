// O(n + E alpha(n)) time - a tree on n nodes has exactly n - 1 edges; with that count, it is
// a tree exactly when no edge closes a cycle, which union-find detects.
function validTree(n: number, edges: number[][]): boolean {
  if (edges.length !== n - 1) return false;
  const p: number[] = Array.from({ length: n }, (_, i) => i);
  const size: number[] = Array(n).fill(1);
  // Iterative with path halving: a recursive find can go 10^5 deep before compressing.
  const find = (x: number): number => {
    while (p[x] !== x) {
      p[x] = p[p[x]];
      x = p[x];
    }
    return x;
  };
  for (const [a, b] of edges) {
    let pa = find(a);
    let pb = find(b);
    if (pa === pb) return false;
    // Union by size keeps every tree shallow.
    if (size[pa] < size[pb]) [pa, pb] = [pb, pa];
    p[pb] = pa;
    size[pa] += size[pb];
  }
  // n - 1 merges from n pieces leave exactly one: connected.
  return true;
}

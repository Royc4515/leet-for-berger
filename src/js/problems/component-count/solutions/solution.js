/**
 * O(n + E) in practice - union-find. Iterative on purpose: a recursive DFS over a 10^5-node
 * path would overflow the call stack.
 * @param {number} n
 * @param {number[][]} edges
 * @return {number}
 */
function countComponents(n, edges) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = Array(n).fill(1);
  const find = (x) => {
    while (parent[x] !== x) {
      // Path halving: point x at its grandparent so later finds take fewer steps.
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let count = n;
  for (const [a, b] of edges) {
    let ra = find(a);
    let rb = find(b);
    // Same component already: a cycle edge or a duplicate, so no merge.
    if (ra === rb) continue;
    // Union by size keeps every tree's height logarithmic.
    if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    size[ra] += size[rb];
    count--;
  }
  return count;
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1400-1499/1448.Count%20Good%20Nodes%20in%20Binary%20Tree/Solution.ts
// O(n) time, O(h) stack. Each call receives the largest value on the path above it as a
// parameter, so every branch has its own copy and a sibling's values never leak in.
function goodNodes(root: TreeNode | null): number {
  const dfs = (node: TreeNode | null, above: number): number => {
    if (!node) return 0;
    // A tie with the path maximum still leads, hence >=.
    const here = node.val >= above ? 1 : 0;
    const top = Math.max(above, node.val);
    return here + dfs(node.left, top) + dfs(node.right, top);
  };
  // Minus infinity is below every value, so the root always counts.
  return dfs(root, -Infinity);
}

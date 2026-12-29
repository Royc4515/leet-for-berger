// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0236.Lowest%20Common%20Ancestor%20of%20a%20Binary%20Tree/Solution.ts
// O(n) time, O(h) stack: each subtree reports the target it holds (or null); the first node where
// both sides report is the lowest shared ancestor.
function lowestSharedAncestor(root: TreeNode | null, p: number, q: number): number {
  const find = (node: TreeNode | null): TreeNode | null => {
    // A target stops the search: if the other one is below, this node is the answer anyway.
    if (!node || node.val === p || node.val === q) return node;
    const left = find(node.left);
    const right = find(node.right);
    return left && right ? node : left || right;
  };
  // Both targets exist, so the search always finds a node.
  return find(root)!.val;
}

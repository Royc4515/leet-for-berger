// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0110.Balanced%20Binary%20Tree/Solution.ts
// O(n) time, O(h) stack: one post-order pass returns each subtree's height, or -1 once any node
// inside it is out of balance.
function isBalanced(root: TreeNode | null): boolean {
  const height = (node: TreeNode | null): number => {
    if (node === null) return 0;
    const left = height(node.left);
    // A broken subtree already settles the answer, so skip the other side.
    if (left === -1) return -1;
    const right = height(node.right);
    // Check -1 before comparing: -1 against an empty side would look like a difference of 1.
    if (right === -1 || Math.abs(left - right) > 1) return -1;
    return 1 + Math.max(left, right);
  };
  return height(root) !== -1;
}

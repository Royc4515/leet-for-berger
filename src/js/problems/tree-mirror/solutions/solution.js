// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0226.Invert%20Binary%20Tree/Solution.js
/**
 * O(n) time, O(h) stack: mirror both subtrees, then hang each on the other side.
 * @param {TreeNode} root
 * @return {TreeNode}
 */
function invertTree(root) {
  if (!root) return null;
  // Both results are computed before either pointer changes, so no subtree is lost.
  const left = invertTree(root.left);
  const right = invertTree(root.right);
  root.left = right;
  root.right = left;
  return root;
}

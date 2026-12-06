// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0100.Same%20Tree/Solution.js
/**
 * O(n) time, O(h) stack: twins agree at the root and pair up subtree by subtree.
 * @param {TreeNode} p
 * @param {TreeNode} q
 * @return {boolean}
 */
function isSameTree(p, q) {
  if (!p && !q) return true;
  // Exactly one missing means the shapes differ, even if every value seen so far matched.
  if (!p || !q || p.val !== q.val) return false;
  return isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}

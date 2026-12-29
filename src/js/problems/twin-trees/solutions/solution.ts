// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0100.Same%20Tree/Solution.ts
// O(n) time, O(h) stack: twins agree at the root and pair up subtree by subtree.
function isSameTree(p: TreeNode | null, q: TreeNode | null): boolean {
  if (p === null && q === null) return true;
  // Exactly one missing means the shapes differ, even if every value seen so far matched.
  if (p === null || q === null || p.val !== q.val) return false;
  return isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}

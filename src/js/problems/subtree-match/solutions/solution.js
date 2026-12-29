// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0500-0599/0572.Subtree%20of%20Another%20Tree/Solution.js
/**
 * O(m * n) time, O(h) stack: every node of root is a candidate top, checked in lock step.
 * @param {TreeNode} root
 * @param {TreeNode} subRoot
 * @return {boolean}
 */
function isSubtree(root, subRoot) {
  // Both must end together: a candidate with an extra child below is not a copy.
  const same = (p, q) => {
    if (!p || !q) return p === q;
    return p.val === q.val && same(p.left, q.left) && same(p.right, q.right);
  };
  if (!root) return false;
  // A failed comparison here says nothing about the nodes below, so keep searching both sides.
  return same(root, subRoot) || isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
}

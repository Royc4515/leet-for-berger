public class Solution {
    // O(n) time, O(h) stack: twins agree at the root and pair up subtree by subtree.
    public bool IsSameTree(TreeNode p, TreeNode q) {
        if (p == null && q == null) return true;
        // Exactly one missing means the shapes differ, even if every value seen so far matched.
        if (p == null || q == null || p.val != q.val) return false;
        return IsSameTree(p.left, q.left) && IsSameTree(p.right, q.right);
    }
}

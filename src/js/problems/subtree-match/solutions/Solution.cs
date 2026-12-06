public class Solution {
    // O(m * n) time, O(h) stack: every node of root is a candidate top, checked in lock step.
    public bool IsSubtree(TreeNode root, TreeNode subRoot) {
        if (root == null) return false;
        // A failed comparison here says nothing about the nodes below, so keep searching both sides.
        return Same(root, subRoot) || IsSubtree(root.left, subRoot) || IsSubtree(root.right, subRoot);
    }

    private bool Same(TreeNode p, TreeNode q) {
        // Both must end together: a candidate with an extra child below is not a copy.
        if (p == null || q == null) return p == q;
        return p.val == q.val && Same(p.left, q.left) && Same(p.right, q.right);
    }
}

public class Solution {
    // O(n) time, O(h) stack: one post-order pass returns each subtree's height, or -1 once any
    // node inside it is out of balance.
    public bool IsBalanced(TreeNode root) {
        return Height(root) != -1;
    }

    private int Height(TreeNode node) {
        if (node == null) return 0;
        int left = Height(node.left);
        // A broken subtree already settles the answer, so skip the other side.
        if (left == -1) return -1;
        int right = Height(node.right);
        // Check -1 before comparing: -1 against an empty side would look like a difference of 1.
        if (right == -1 || Math.Abs(left - right) > 1) return -1;
        return 1 + Math.Max(left, right);
    }
}

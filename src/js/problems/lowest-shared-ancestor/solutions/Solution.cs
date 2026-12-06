public class Solution {
    // O(n) time, O(h) stack: each subtree reports the target it holds (or null); the first node
    // where both sides report is the lowest shared ancestor.
    public int LowestSharedAncestor(TreeNode root, int p, int q) {
        return Find(root, p, q).val;
    }

    private TreeNode Find(TreeNode node, int p, int q) {
        // A target stops the search: if the other one is below, this node is the answer anyway.
        if (node == null || node.val == p || node.val == q) return node;
        TreeNode left = Find(node.left, p, q);
        TreeNode right = Find(node.right, p, q);
        if (left != null && right != null) return node;
        return left ?? right;
    }
}

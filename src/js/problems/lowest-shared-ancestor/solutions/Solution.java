// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0236.Lowest%20Common%20Ancestor%20of%20a%20Binary%20Tree/Solution.java
class Solution {
    // O(n) time, O(h) stack: each subtree reports the target it holds (or null); the first node
    // where both sides report is the lowest shared ancestor.
    public int lowestSharedAncestor(TreeNode root, int p, int q) {
        return find(root, p, q).val;
    }

    private TreeNode find(TreeNode node, int p, int q) {
        // A target stops the search: if the other one is below, this node is the answer anyway.
        if (node == null || node.val == p || node.val == q) return node;
        TreeNode left = find(node.left, p, q);
        TreeNode right = find(node.right, p, q);
        if (left != null && right != null) return node;
        return left != null ? left : right;
    }
}

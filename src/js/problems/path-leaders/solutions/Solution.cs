// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1400-1499/1448.Count%20Good%20Nodes%20in%20Binary%20Tree/Solution.java
public class Solution {
    // O(n) time, O(h) stack. The count is returned up the recursion instead of kept in a field,
    // so an instance reused across calls starts clean.
    public int GoodNodes(TreeNode root) {
        // Below every allowed value, so the root always counts.
        return Dfs(root, int.MinValue);
    }

    // above is the largest value on the path to node; as a parameter, each branch has its own copy.
    private static int Dfs(TreeNode node, int above) {
        if (node == null) return 0;
        // A tie with the path maximum still leads, hence >=.
        int here = node.val >= above ? 1 : 0;
        int top = Math.Max(above, node.val);
        return here + Dfs(node.left, top) + Dfs(node.right, top);
    }
}

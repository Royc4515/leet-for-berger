// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0105.Construct%20Binary%20Tree%20from%20Preorder%20and%20Inorder%20Traversal/Solution.java
import java.util.HashMap;
import java.util.Map;

class Solution {
    private int[] preorder;
    private final Map<Integer, Integer> index = new HashMap<>();

    // O(n) time, O(n) space: map each value to its inorder index once, then split recursively.
    public TreeNode buildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
        // One map lookup per node replaces a scan of inorder, which would make the build O(n^2).
        for (int i = 0; i < inorder.length; i++) index.put(inorder[i], i);
        return build(0, 0, preorder.length);
    }

    // Builds the subtree whose preorder starts at i and whose inorder is the n values from j.
    private TreeNode build(int i, int j, int n) {
        if (n <= 0) return null;
        int k = index.get(preorder[i]);
        int leftSize = k - j;
        // The left subtree is the next leftSize values of preorder; the right one follows it.
        TreeNode left = build(i + 1, j, leftSize);
        TreeNode right = build(i + 1 + leftSize, k + 1, n - 1 - leftSize);
        return new TreeNode(preorder[i], left, right);
    }
}

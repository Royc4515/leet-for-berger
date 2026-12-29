public class Solution {
    private int[] preorder;
    private readonly Dictionary<int, int> index = new Dictionary<int, int>();

    // O(n) time, O(n) space: map each value to its inorder index once, then split recursively.
    public TreeNode BuildTree(int[] preorder, int[] inorder) {
        this.preorder = preorder;
        // One map lookup per node replaces a scan of inorder, which would make the build O(n^2).
        for (int i = 0; i < inorder.Length; i++) index[inorder[i]] = i;
        return Build(0, 0, preorder.Length);
    }

    // Builds the subtree whose preorder starts at i and whose inorder is the n values from j.
    private TreeNode Build(int i, int j, int n) {
        if (n <= 0) return null;
        int k = index[preorder[i]];
        int leftSize = k - j;
        // The left subtree is the next leftSize values of preorder; the right one follows it.
        TreeNode left = Build(i + 1, j, leftSize);
        TreeNode right = Build(i + 1 + leftSize, k + 1, n - 1 - leftSize);
        return new TreeNode(preorder[i], left, right);
    }
}

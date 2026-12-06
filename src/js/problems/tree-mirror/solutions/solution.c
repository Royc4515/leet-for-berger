// O(n) time, O(h) stack: mirror both subtrees, then hang each on the other side.
struct TreeNode* invertTree(struct TreeNode* root) {
    if (!root) return NULL;
    // Both results are computed before either pointer changes, so no subtree is lost.
    struct TreeNode* left = invertTree(root->left);
    struct TreeNode* right = invertTree(root->right);
    root->left = right;
    root->right = left;
    return root;
}

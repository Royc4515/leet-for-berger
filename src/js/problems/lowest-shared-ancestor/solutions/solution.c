// O(n) time, O(h) stack: each subtree reports the target it holds (or NULL); the first node where
// both sides report is the lowest shared ancestor.
static struct TreeNode* findShared(struct TreeNode* node, int p, int q) {
    // A target stops the search: if the other one is below, this node is the answer anyway.
    if (!node || node->val == p || node->val == q) return node;
    struct TreeNode* left = findShared(node->left, p, q);
    struct TreeNode* right = findShared(node->right, p, q);
    if (left && right) return node;
    return left ? left : right;
}

int lowestSharedAncestor(struct TreeNode* root, int p, int q) {
    // Recursion is safe: the tree height is at most 500.
    return findShared(root, p, q)->val;
}

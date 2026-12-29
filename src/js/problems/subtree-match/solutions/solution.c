// Both must end together: a candidate with an extra child below is not a copy.
static bool subtreeMatchSame(struct TreeNode* p, struct TreeNode* q) {
    if (!p || !q) return p == q;
    return p->val == q->val && subtreeMatchSame(p->left, q->left) && subtreeMatchSame(p->right, q->right);
}

// O(m * n) time, O(h) stack: every node of root is a candidate top, checked in lock step.
bool isSubtree(struct TreeNode* root, struct TreeNode* subRoot) {
    if (!root) return false;
    // A failed comparison here says nothing about the nodes below, so keep searching both sides.
    return subtreeMatchSame(root, subRoot) || isSubtree(root->left, subRoot) || isSubtree(root->right, subRoot);
}

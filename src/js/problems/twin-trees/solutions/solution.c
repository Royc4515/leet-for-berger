// O(n) time, O(h) stack: twins agree at the root and pair up subtree by subtree.
bool isSameTree(struct TreeNode* p, struct TreeNode* q) {
    if (!p && !q) return true;
    // Exactly one missing means the shapes differ, even if every value seen so far matched.
    if (!p || !q || p->val != q->val) return false;
    return isSameTree(p->left, q->left) && isSameTree(p->right, q->right);
}

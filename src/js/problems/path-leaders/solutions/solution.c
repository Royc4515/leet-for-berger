// O(n) time, O(h) stack. above is the largest value on the path to node; passed by value, each
// branch has its own copy, so a sibling's values never leak in.
static int countLeaders(struct TreeNode* node, int above) {
    if (!node) return 0;
    // A tie with the path maximum still leads, hence >=.
    int here = node->val >= above ? 1 : 0;
    int top = node->val > above ? node->val : above;
    return here + countLeaders(node->left, top) + countLeaders(node->right, top);
}

int goodNodes(struct TreeNode* root) {
    // Below every allowed value, so the root always counts.
    return countLeaders(root, INT_MIN);
}

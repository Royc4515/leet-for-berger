// O(n) time, O(h) stack: one post-order pass returns each subtree's height, or -1 once any node
// inside it is out of balance.
static int heightBalanceHeight(struct TreeNode* node) {
    if (!node) return 0;
    int left = heightBalanceHeight(node->left);
    // A broken subtree already settles the answer, so skip the other side.
    if (left == -1) return -1;
    int right = heightBalanceHeight(node->right);
    // Check -1 before comparing: -1 against an empty side would look like a difference of 1.
    if (right == -1 || abs(left - right) > 1) return -1;
    return 1 + (left > right ? left : right);
}

bool isBalanced(struct TreeNode* root) {
    return heightBalanceHeight(root) != -1;
}

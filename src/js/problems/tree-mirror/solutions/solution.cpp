// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0226.Invert%20Binary%20Tree/Solution.cpp
class Solution {
public:
    // O(n) time, O(h) stack: mirror both subtrees, then hang each on the other side.
    TreeNode* invertTree(TreeNode* root) {
        if (!root) return nullptr;
        // Both results are computed before either pointer changes, so no subtree is lost.
        TreeNode* left = invertTree(root->left);
        TreeNode* right = invertTree(root->right);
        root->left = right;
        root->right = left;
        return root;
    }
};

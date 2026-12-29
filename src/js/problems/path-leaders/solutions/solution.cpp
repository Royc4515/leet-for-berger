// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1400-1499/1448.Count%20Good%20Nodes%20in%20Binary%20Tree/Solution.cpp
class Solution {
public:
    // O(n) time, O(h) stack. Below every allowed value, so the root always counts.
    int goodNodes(TreeNode* root) {
        return dfs(root, INT_MIN);
    }

private:
    // above is the largest value on the path to node; passed by value, each branch has its own copy.
    int dfs(TreeNode* node, int above) {
        if (!node) return 0;
        // A tie with the path maximum still leads, hence >=.
        int here = node->val >= above ? 1 : 0;
        int top = max(above, node->val);
        return here + dfs(node->left, top) + dfs(node->right, top);
    }
};

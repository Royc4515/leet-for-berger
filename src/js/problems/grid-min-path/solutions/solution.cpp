// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0064.Minimum%20Path%20Sum/Solution.cpp
class Solution {
public:
    // O(m * n) time, O(n) extra space. A cell is entered only from above or from the left, so its
    // cheapest cost is its own plus the smaller of those two. Row i only reads row i - 1, so one
    // row of answers is enough: best[j] still holds the cell above until it is overwritten.
    int minPathSum(vector<vector<int>>& grid) {
        int n = grid[0].size();
        // INT_MAX stands for "unreachable" on the first row; min() picks the left value there
        // before any addition, so it never overflows.
        vector<int> best(n, INT_MAX);
        best[0] = 0;
        for (const auto& row : grid) {
            best[0] += row[0];
            for (int j = 1; j < n; j++) best[j] = min(best[j], best[j - 1]) + row[j];
        }
        return best[n - 1];
    }
};

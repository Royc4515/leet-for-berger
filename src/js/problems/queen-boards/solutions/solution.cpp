// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.cpp
class Solution {
public:
    // O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
    // queen covers it. Trying columns left to right emits the boards in the required order.
    vector<vector<string>> solveNQueens(int n) {
        vector<bool> col(n);
        // r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
        vector<bool> dg(n << 1);
        vector<bool> udg(n << 1);
        vector<vector<string>> ans;
        vector<string> t(n, string(n, '.'));
        function<void(int)> dfs = [&](int i) -> void {
            if (i == n) {
                // push_back copies t, so later changes to t do not reach the recorded board.
                ans.push_back(t);
                return;
            }
            for (int j = 0; j < n; ++j) {
                if (col[j] || dg[i + j] || udg[n - i + j]) continue;
                t[i][j] = 'Q';
                col[j] = dg[i + j] = udg[n - i + j] = true;
                dfs(i + 1);
                col[j] = dg[i + j] = udg[n - i + j] = false;
                t[i][j] = '.';
            }
        };
        dfs(0);
        return ans;
    }
};

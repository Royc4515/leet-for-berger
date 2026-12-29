// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0130.Surrounded%20Regions/Solution.cpp
class Solution {
public:
    // O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
    // interior 'O'. An explicit stack, because one corridor can be ~20,000 cells deep. The board
    // is edited in place and returned, since the judge checks the return value.
    vector<string> fillEnclosed(vector<string>& board) {
        int m = board.size(), n = board[0].size();
        vector<int> stk;
        // '.' marks a safe cell when it is pushed, so no cell enters the stack twice.
        auto mark = [&](int i, int j) {
            if (board[i][j] == 'O') {
                board[i][j] = '.';
                stk.push_back(i * n + j);
            }
        };
        for (int i = 0; i < m; ++i) {
            mark(i, 0);
            mark(i, n - 1);
        }
        for (int j = 0; j < n; ++j) {
            mark(0, j);
            mark(m - 1, j);
        }
        int dirs[5] = {-1, 0, 1, 0, -1};
        while (!stk.empty()) {
            int cell = stk.back();
            stk.pop_back();
            int r = cell / n, c = cell % n;
            for (int k = 0; k < 4; ++k) {
                int x = r + dirs[k], y = c + dirs[k + 1];
                if (x >= 0 && x < m && y >= 0 && y < n) mark(x, y);
            }
        }
        // Whatever the edge flood missed is still 'O', so it is enclosed.
        for (auto& row : board)
            for (auto& ch : row) ch = ch == '.' ? 'O' : 'X';
        return board;
    }
};

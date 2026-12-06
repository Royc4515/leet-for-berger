class Solution {
public:
    // O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
    // neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
    vector<vector<int>> pacificAtlantic(vector<vector<int>>& heights) {
        int m = heights.size(), n = heights[0].size();
        vector<int> pacific, atlantic;
        for (int c = 0; c < n; c++) {
            pacific.push_back(c);
            atlantic.push_back((m - 1) * n + c);
        }
        for (int r = 0; r < m; r++) {
            pacific.push_back(r * n);
            atlantic.push_back(r * n + n - 1);
        }
        vector<char> a = climb(heights, pacific), b = climb(heights, atlantic);
        // A row-major scan yields the cells already sorted by row, then column.
        vector<vector<int>> out;
        for (int i = 0; i < m * n; i++)
            if (a[i] && b[i]) out.push_back({i / n, i % n});
        return out;
    }

private:
    static vector<char> climb(const vector<vector<int>>& heights, const vector<int>& starts) {
        int m = heights.size(), n = heights[0].size();
        vector<char> seen(m * n, 0);
        // Each cell is queued at most once (marked on push), so m * n slots are enough.
        vector<int> queue(m * n);
        int tail = 0;
        for (int s : starts) {
            if (!seen[s]) {
                seen[s] = 1;
                queue[tail++] = s;
            }
        }
        const int dirs[4][2] = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        for (int head = 0; head < tail; head++) {
            int r = queue[head] / n, c = queue[head] % n;
            for (auto& d : dirs) {
                int x = r + d[0], y = c + d[1];
                if (x < 0 || x >= m || y < 0 || y >= n || seen[x * n + y] || heights[x][y] < heights[r][c]) continue;
                seen[x * n + y] = 1;
                queue[tail++] = x * n + y;
            }
        }
        return seen;
    }
};

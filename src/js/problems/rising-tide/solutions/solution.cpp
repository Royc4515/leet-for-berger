class Solution {
public:
    // O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the
    // top-left corner, always through its lowest border cell. The highest elevation taken so far
    // is the earliest time the newest cell can be reached.
    int swimInWater(vector<vector<int>>& grid) {
        int n = grid.size(), total = n * n;
        // Elevations are distinct, so an elevation names its cell: the heap holds plain ints.
        vector<int> pos(total);
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < n; ++j) pos[grid[i][j]] = i * n + j;
        }
        vector<char> seen(total, 0);
        seen[0] = 1;
        priority_queue<int, vector<int>, greater<int>> pq;
        pq.push(grid[0][0]);
        const int di[4] = {-1, 1, 0, 0};
        const int dj[4] = {0, 0, -1, 1};
        int answer = 0;
        while (true) {
            int v = pq.top();
            pq.pop();
            answer = max(answer, v);
            int at = pos[v];
            if (at == total - 1) return answer;
            int i = at / n, j = at % n;
            for (int d = 0; d < 4; ++d) {
                int x = i + di[d], y = j + dj[d];
                // A cell is marked when pushed: its key is its own elevation, which never improves.
                if (x >= 0 && x < n && y >= 0 && y < n && !seen[x * n + y]) {
                    seen[x * n + y] = 1;
                    pq.push(grid[x][y]);
                }
            }
        }
    }
};

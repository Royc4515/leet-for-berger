public class Solution {
    // O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the
    // top-left corner, always through its lowest border cell. The highest elevation taken so far
    // is the earliest time the newest cell can be reached.
    public int SwimInWater(int[][] grid) {
        int n = grid.Length, total = n * n;
        // Elevations are distinct, so an elevation names its cell: the heap holds plain ints.
        var pos = new int[total];
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < n; ++j) {
                pos[grid[i][j]] = i * n + j;
            }
        }
        var seen = new bool[total];
        seen[0] = true;
        var pq = new PriorityQueue<int, int>();
        pq.Enqueue(grid[0][0], grid[0][0]);
        int[] di = { -1, 1, 0, 0 };
        int[] dj = { 0, 0, -1, 1 };
        int answer = 0;
        while (true) {
            int v = pq.Dequeue();
            answer = Math.Max(answer, v);
            int at = pos[v];
            if (at == total - 1) {
                return answer;
            }
            int r = at / n, c = at % n;
            for (int d = 0; d < 4; ++d) {
                int x = r + di[d], y = c + dj[d];
                // A cell is marked when pushed: its key is its own elevation, which never improves.
                if (x >= 0 && x < n && y >= 0 && y < n && !seen[x * n + y]) {
                    seen[x * n + y] = true;
                    pq.Enqueue(grid[x][y], grid[x][y]);
                }
            }
        }
    }
}

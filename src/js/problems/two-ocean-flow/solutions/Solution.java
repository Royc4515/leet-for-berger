import java.util.*;

class Solution {
    private static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    // O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
    // neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
    public int[][] pacificAtlantic(int[][] heights) {
        int m = heights.length, n = heights[0].length;
        int[] pacific = new int[m + n], atlantic = new int[m + n];
        for (int c = 0; c < n; c++) {
            pacific[c] = c;
            atlantic[c] = (m - 1) * n + c;
        }
        for (int r = 0; r < m; r++) {
            pacific[n + r] = r * n;
            atlantic[n + r] = r * n + n - 1;
        }
        boolean[] a = climb(heights, pacific), b = climb(heights, atlantic);
        // A row-major scan yields the cells already sorted by row, then column.
        List<int[]> out = new ArrayList<>();
        for (int i = 0; i < m * n; i++) if (a[i] && b[i]) out.add(new int[] {i / n, i % n});
        return out.toArray(new int[0][]);
    }

    private static boolean[] climb(int[][] heights, int[] starts) {
        int m = heights.length, n = heights[0].length;
        boolean[] seen = new boolean[m * n];
        // Each cell is queued at most once (marked on push), so m * n slots are enough.
        int[] queue = new int[m * n];
        int tail = 0;
        for (int s : starts) {
            if (!seen[s]) {
                seen[s] = true;
                queue[tail++] = s;
            }
        }
        for (int head = 0; head < tail; head++) {
            int r = queue[head] / n, c = queue[head] % n;
            for (int[] d : DIRS) {
                int x = r + d[0], y = c + d[1];
                if (x < 0 || x >= m || y < 0 || y >= n || seen[x * n + y] || heights[x][y] < heights[r][c]) continue;
                seen[x * n + y] = true;
                queue[tail++] = x * n + y;
            }
        }
        return seen;
    }
}

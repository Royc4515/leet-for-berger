// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.java
import java.util.*;

class Solution {
    private List<List<String>> ans;
    private boolean[] col;
    private boolean[] dg;
    private boolean[] udg;
    private char[][] g;
    private int n;

    // O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
    // queen covers it. Trying columns left to right emits the boards in the required order.
    public List<List<String>> solveNQueens(int n) {
        this.n = n;
        ans = new ArrayList<>();
        col = new boolean[n];
        // r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
        dg = new boolean[n << 1];
        udg = new boolean[n << 1];
        g = new char[n][n];
        for (char[] row : g) {
            Arrays.fill(row, '.');
        }
        dfs(0);
        return ans;
    }

    private void dfs(int i) {
        if (i == n) {
            // Copy the rows now: g keeps changing as the search goes on.
            List<String> board = new ArrayList<>(n);
            for (char[] row : g) {
                board.add(new String(row));
            }
            ans.add(board);
            return;
        }
        for (int j = 0; j < n; ++j) {
            if (col[j] || dg[i + j] || udg[n - i + j]) {
                continue;
            }
            g[i][j] = 'Q';
            col[j] = dg[i + j] = udg[n - i + j] = true;
            dfs(i + 1);
            col[j] = dg[i + j] = udg[n - i + j] = false;
            g[i][j] = '.';
        }
    }
}

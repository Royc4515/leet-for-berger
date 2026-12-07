// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.cs
public class Solution {
    private IList<IList<string>> ans;
    private bool[] col;
    private bool[] dg;
    private bool[] udg;
    private char[][] g;
    private int n;

    // O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
    // queen covers it. Trying columns left to right emits the boards in the required order.
    public IList<IList<string>> SolveNQueens(int n) {
        this.n = n;
        ans = new List<IList<string>>();
        col = new bool[n];
        // r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
        dg = new bool[n << 1];
        udg = new bool[n << 1];
        g = new char[n][];
        for (int i = 0; i < n; ++i) {
            g[i] = new char[n];
            Array.Fill(g[i], '.');
        }
        Dfs(0);
        return ans;
    }

    private void Dfs(int i) {
        if (i == n) {
            // Copy the rows now: g keeps changing as the search goes on.
            var board = new List<string>(n);
            foreach (char[] row in g) {
                board.Add(new string(row));
            }
            ans.Add(board);
            return;
        }
        for (int j = 0; j < n; ++j) {
            if (col[j] || dg[i + j] || udg[n - i + j]) {
                continue;
            }
            g[i][j] = 'Q';
            col[j] = dg[i + j] = udg[n - i + j] = true;
            Dfs(i + 1);
            col[j] = dg[i + j] = udg[n - i + j] = false;
            g[i][j] = '.';
        }
    }
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0130.Surrounded%20Regions/Solution.cs
public class Solution {
    private char[][] grid;
    private int[] stack;
    private int top;
    private int n;

    // O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
    // interior 'O'. An explicit stack, because one corridor can be ~20,000 cells deep and a
    // recursive flood would overflow the call stack. Strings are immutable, so work on char
    // arrays and return the edited board.
    public string[] FillEnclosed(string[] board) {
        int m = board.Length;
        n = board[0].Length;
        grid = new char[m][];
        for (int i = 0; i < m; ++i) grid[i] = board[i].ToCharArray();
        // Each cell is pushed at most once (marked on push), so m * n slots are enough.
        stack = new int[m * n];
        top = 0;
        for (int i = 0; i < m; ++i) {
            Mark(i, 0);
            Mark(i, n - 1);
        }
        for (int j = 0; j < n; ++j) {
            Mark(0, j);
            Mark(m - 1, j);
        }
        int[] dirs = { -1, 0, 1, 0, -1 };
        while (top > 0) {
            int cell = stack[--top];
            int r = cell / n, c = cell % n;
            for (int k = 0; k < 4; ++k) {
                int x = r + dirs[k], y = c + dirs[k + 1];
                if (x >= 0 && x < m && y >= 0 && y < n) Mark(x, y);
            }
        }
        // Whatever the edge flood missed is still 'O', so it is enclosed.
        var ans = new string[m];
        for (int i = 0; i < m; ++i) {
            for (int j = 0; j < n; ++j) grid[i][j] = grid[i][j] == '.' ? 'O' : 'X';
            ans[i] = new string(grid[i]);
        }
        return ans;
    }

    // '.' marks a safe cell when it is pushed, so no cell enters the stack twice.
    private void Mark(int i, int j) {
        if (grid[i][j] == 'O') {
            grid[i][j] = '.';
            stack[top++] = i * n + j;
        }
    }
}

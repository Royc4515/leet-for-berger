// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0064.Minimum%20Path%20Sum/Solution.cs
public class Solution {
    // O(m * n) time, O(n) extra space. A cell is entered only from above or from the left, so its
    // cheapest cost is its own plus the smaller of those two. Row i only reads row i - 1, so one
    // row of answers is enough: best[j] still holds the cell above until it is overwritten.
    public int MinPathSum(int[][] grid) {
        int n = grid[0].Length;
        var best = new int[n];
        // int.MaxValue stands for "unreachable" on the first row; Math.Min picks the left value
        // there before any addition, so it never overflows.
        Array.Fill(best, int.MaxValue);
        best[0] = 0;
        foreach (int[] row in grid) {
            best[0] += row[0];
            for (int j = 1; j < n; j++) best[j] = Math.Min(best[j], best[j - 1]) + row[j];
        }
        return best[n - 1];
    }
}

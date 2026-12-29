// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.cs
public class Solution {
    // O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
    public int LongestCommonSubsequence(string text1, string text2) {
        if (text2.Length > text1.Length) (text1, text2) = (text2, text1);
        int m = text1.Length, n = text2.Length;
        var prev = new int[n + 1];
        var cur = new int[n + 1];
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (text1[i - 1] == text2[j - 1]) {
                    // A matching last pair extends the best answer for both shorter prefixes.
                    cur[j] = prev[j - 1] + 1;
                } else {
                    // One of the two last letters is unused: drop either and keep the better result.
                    cur[j] = Math.Max(prev[j], cur[j - 1]);
                }
            }
            (prev, cur) = (cur, prev);
        }
        return prev[n];
    }
}

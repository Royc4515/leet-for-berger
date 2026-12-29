// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.java
class Solution {
    // O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
    public int longestCommonSubsequence(String text1, String text2) {
        if (text2.length() > text1.length()) {
            String t = text1;
            text1 = text2;
            text2 = t;
        }
        int m = text1.length(), n = text2.length();
        int[] prev = new int[n + 1];
        int[] cur = new int[n + 1];
        for (int i = 1; i <= m; ++i) {
            for (int j = 1; j <= n; ++j) {
                if (text1.charAt(i - 1) == text2.charAt(j - 1)) {
                    // A matching last pair extends the best answer for both shorter prefixes.
                    cur[j] = prev[j - 1] + 1;
                } else {
                    // One of the two last letters is unused: drop either and keep the better result.
                    cur[j] = Math.max(prev[j], cur[j - 1]);
                }
            }
            int[] t = prev;
            prev = cur;
            cur = t;
        }
        return prev[n];
    }
}

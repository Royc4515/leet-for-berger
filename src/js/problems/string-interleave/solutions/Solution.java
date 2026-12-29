class Solution {
    // O(m * n) time, O(n) space. dp[j] says whether the first i letters of s1 and the first j of
    // s2 weave into the first i + j letters of s3; row i only reads row i - 1, so one row is enough.
    public boolean isInterleave(String s1, String s2, String s3) {
        int m = s1.length(), n = s2.length();
        if (m + n != s3.length()) return false;
        boolean[] dp = new boolean[n + 1];
        dp[0] = true;
        for (int j = 1; j <= n; ++j) dp[j] = dp[j - 1] && s2.charAt(j - 1) == s3.charAt(j - 1);
        for (int i = 1; i <= m; ++i) {
            char a = s1.charAt(i - 1);
            dp[0] = dp[0] && a == s3.charAt(i - 1);
            for (int j = 1; j <= n; ++j) {
                char c = s3.charAt(i + j - 1);
                // Before the update dp[j] still holds row i - 1 (last letter from s1); dp[j - 1]
                // is already row i (last letter from s2).
                dp[j] = (dp[j] && a == c) || (dp[j - 1] && s2.charAt(j - 1) == c);
            }
        }
        return dp[n];
    }
}

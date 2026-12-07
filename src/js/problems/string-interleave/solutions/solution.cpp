class Solution {
public:
    // O(m * n) time, O(n) space. dp[j] says whether the first i letters of s1 and the first j of
    // s2 weave into the first i + j letters of s3; row i only reads row i - 1, so one row is enough.
    bool isInterleave(string s1, string s2, string s3) {
        int m = s1.size(), n = s2.size();
        if (m + n != (int)s3.size()) return false;
        // vector<char>, not vector<bool>: plain bytes avoid the bit-packed proxy in the hot loop.
        vector<char> dp(n + 1, 0);
        dp[0] = 1;
        for (int j = 1; j <= n; ++j) dp[j] = dp[j - 1] && s2[j - 1] == s3[j - 1];
        for (int i = 1; i <= m; ++i) {
            char a = s1[i - 1];
            dp[0] = dp[0] && a == s3[i - 1];
            for (int j = 1; j <= n; ++j) {
                char c = s3[i + j - 1];
                // Before the update dp[j] still holds row i - 1 (last letter from s1); dp[j - 1]
                // is already row i (last letter from s2).
                dp[j] = (dp[j] && a == c) || (dp[j - 1] && s2[j - 1] == c);
            }
        }
        return dp[n];
    }
};

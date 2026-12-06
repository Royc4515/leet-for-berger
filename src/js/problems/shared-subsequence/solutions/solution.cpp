// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.cpp
class Solution {
public:
    // O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
    int longestCommonSubsequence(string text1, string text2) {
        if (text2.size() > text1.size()) swap(text1, text2);
        int m = text1.size(), n = text2.size();
        vector<int> prev(n + 1, 0), cur(n + 1, 0);
        for (int i = 1; i <= m; ++i) {
            for (int j = 1; j <= n; ++j) {
                if (text1[i - 1] == text2[j - 1]) {
                    // A matching last pair extends the best answer for both shorter prefixes.
                    cur[j] = prev[j - 1] + 1;
                } else {
                    // One of the two last letters is unused: drop either and keep the better result.
                    cur[j] = max(prev[j], cur[j - 1]);
                }
            }
            swap(prev, cur);
        }
        return prev[n];
    }
};

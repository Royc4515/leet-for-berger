// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0115.Distinct%20Subsequences/Solution.cpp
class Solution {
public:
    // O(m * n) time, O(n) space. ways[j] counts the picks of t's first j letters from the letters
    // of s seen so far; each letter of s is either skipped or used as the last letter of a pick.
    int numDistinct(string s, string t) {
        const int MOD = 1000000007;
        int m = s.size(), n = t.size();
        if (n > m) return 0;
        vector<int> ways(n + 1, 0);
        ways[0] = 1; // the empty prefix of t is picked one way: take nothing
        for (char c : s) {
            // Right to left, so ways[j - 1] still holds the count from before this letter of s:
            // sweeping left to right would let one letter be used twice.
            for (int j = n; j >= 1; --j) {
                if (t[j - 1] == c) {
                    // Two residues can sum past 2^31 - 1, so add in 64 bits before reducing.
                    ways[j] = (int)(((long long)ways[j] + ways[j - 1]) % MOD);
                }
            }
        }
        return ways[n];
    }
};

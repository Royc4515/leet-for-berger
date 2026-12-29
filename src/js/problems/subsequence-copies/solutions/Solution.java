// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0115.Distinct%20Subsequences/Solution.java
class Solution {
    private static final int MOD = 1_000_000_007;

    // O(m * n) time, O(n) space. ways[j] counts the picks of t's first j letters from the letters
    // of s seen so far; each letter of s is either skipped or used as the last letter of a pick.
    public int numDistinct(String s, String t) {
        int m = s.length(), n = t.length();
        if (n > m) return 0;
        int[] ways = new int[n + 1];
        ways[0] = 1; // the empty prefix of t is picked one way: take nothing
        for (int i = 0; i < m; ++i) {
            char c = s.charAt(i);
            // Right to left, so ways[j - 1] still holds the count from before this letter of s:
            // sweeping left to right would let one letter be used twice.
            for (int j = n; j >= 1; --j) {
                if (t.charAt(j - 1) == c) {
                    // Two residues can sum past 2^31 - 1, so add in long before reducing.
                    ways[j] = (int) (((long) ways[j] + ways[j - 1]) % MOD);
                }
            }
        }
        return ways[n];
    }
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0424.Longest%20Repeating%20Character%20Replacement/Solution.java
class Solution {
    // O(n) time - the window never shrinks, so its final length is the longest valid one seen.
    public int characterReplacement(String s, int k) {
        int[] cnt = new int[26];
        int l = 0, mx = 0;
        int n = s.length();
        for (int r = 0; r < n; ++r) {
            mx = Math.max(mx, ++cnt[s.charAt(r) - 'A']);
            // Too many repaints: slide instead of shrinking. A stale mx is safe because the
            // window only grows again once some letter count beats it.
            if (r - l + 1 - mx > k) {
                --cnt[s.charAt(l++) - 'A'];
            }
        }
        return n - l;
    }
}

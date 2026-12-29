class Solution {
    // O(m * n) time, O(n) space: one DP row over pattern prefixes per letter of s.
    public boolean isMatch(String s, String p) {
        int m = s.length(), n = p.length();
        // prev[j]: the letters of s read so far match the first j pattern characters.
        boolean[] prev = new boolean[n + 1];
        boolean[] cur = new boolean[n + 1];
        prev[0] = true;
        // Before any letter, only "x*" pairs that take nothing can match.
        for (int j = 2; j <= n; ++j) prev[j] = p.charAt(j - 1) == '*' && prev[j - 2];
        for (int i = 1; i <= m; ++i) {
            char c = s.charAt(i - 1);
            cur[0] = false;
            for (int j = 1; j <= n; ++j) {
                char pc = p.charAt(j - 1);
                if (pc == '*') {
                    // Drop the pair, or let it take c and stay available for the letters before c.
                    char e = p.charAt(j - 2);
                    cur[j] = cur[j - 2] || ((e == '.' || e == c) && prev[j]);
                } else {
                    cur[j] = (pc == '.' || pc == c) && prev[j - 1];
                }
            }
            boolean[] t = prev;
            prev = cur;
            cur = t;
        }
        return prev[n];
    }
}

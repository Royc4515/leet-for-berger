class Solution {
public:
    // O(m * n) time, O(n) space: one DP row over pattern prefixes per letter of s.
    bool isMatch(string s, string p) {
        int m = s.size(), n = p.size();
        // prev[j]: the letters of s read so far match the first j pattern characters.
        // vector<char>, not vector<bool>: plain bytes are faster to read and write in the inner loop.
        vector<char> prev(n + 1, 0), cur(n + 1, 0);
        prev[0] = 1;
        // Before any letter, only "x*" pairs that take nothing can match.
        for (int j = 2; j <= n; ++j) prev[j] = p[j - 1] == '*' && prev[j - 2];
        for (int i = 1; i <= m; ++i) {
            char c = s[i - 1];
            cur[0] = 0;
            for (int j = 1; j <= n; ++j) {
                char pc = p[j - 1];
                if (pc == '*') {
                    // Drop the pair, or let it take c and stay available for the letters before c.
                    char e = p[j - 2];
                    cur[j] = cur[j - 2] || ((e == '.' || e == c) && prev[j]);
                } else {
                    cur[j] = (pc == '.' || pc == c) && prev[j - 1];
                }
            }
            swap(prev, cur);
        }
        return prev[n];
    }
};

// O(m * n) time, O(n) space: one DP row over pattern prefixes per letter of s.
bool isMatch(char* s, char* p) {
    int m = strlen(s), n = strlen(p);
    // prev[j]: the letters of s read so far match the first j pattern characters.
    bool* prev = calloc(n + 1, sizeof(bool));
    bool* cur = calloc(n + 1, sizeof(bool));
    prev[0] = true;
    // Before any letter, only "x*" pairs that take nothing can match.
    for (int j = 2; j <= n; j++) prev[j] = p[j - 1] == '*' && prev[j - 2];
    for (int i = 1; i <= m; i++) {
        char c = s[i - 1];
        cur[0] = false;
        for (int j = 1; j <= n; j++) {
            char pc = p[j - 1];
            if (pc == '*') {
                // Drop the pair, or let it take c and stay available for the letters before c.
                char e = p[j - 2];
                cur[j] = cur[j - 2] || ((e == '.' || e == c) && prev[j]);
            } else {
                cur[j] = (pc == '.' || pc == c) && prev[j - 1];
            }
        }
        bool* t = prev;
        prev = cur;
        cur = t;
    }
    bool answer = prev[n];
    free(prev);
    free(cur);
    return answer;
}

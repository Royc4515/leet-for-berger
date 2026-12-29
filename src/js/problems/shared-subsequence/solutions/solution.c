// O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
int longestCommonSubsequence(char* text1, char* text2) {
    if (strlen(text2) > strlen(text1)) {
        char* t = text1;
        text1 = text2;
        text2 = t;
    }
    int m = strlen(text1), n = strlen(text2);
    int* prev = calloc(n + 1, sizeof(int));
    int* cur = calloc(n + 1, sizeof(int));
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (text1[i - 1] == text2[j - 1]) {
                // A matching last pair extends the best answer for both shorter prefixes.
                cur[j] = prev[j - 1] + 1;
            } else {
                // One of the two last letters is unused: drop either and keep the better result.
                cur[j] = prev[j] > cur[j - 1] ? prev[j] : cur[j - 1];
            }
        }
        int* t = prev;
        prev = cur;
        cur = t;
    }
    int answer = prev[n];
    free(prev);
    free(cur);
    return answer;
}

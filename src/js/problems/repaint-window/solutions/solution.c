// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0424.Longest%20Repeating%20Character%20Replacement/Solution.cpp
// O(n) time - the window never shrinks, so its final length is the longest valid one seen.
int characterReplacement(char* s, int k) {
    int cnt[26] = {0};
    int l = 0, mx = 0;
    int n = strlen(s);
    for (int r = 0; r < n; r++) {
        int c = s[r] - 'A';
        cnt[c]++;
        if (cnt[c] > mx) mx = cnt[c];
        // Too many repaints: slide instead of shrinking. A stale mx is safe because the
        // window only grows again once some letter count beats it.
        if (r - l + 1 - mx > k) {
            cnt[s[l] - 'A']--;
            l++;
        }
    }
    return n - l;
}

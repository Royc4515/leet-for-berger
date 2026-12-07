// O(m * n) time, O(n) space. ways[j] counts the picks of t's first j letters from the letters of s
// seen so far; each letter of s is either skipped or used as the last letter of a pick.
int numDistinct(char* s, char* t) {
    const int MOD = 1000000007;
    int m = strlen(s), n = strlen(t);
    if (n > m) return 0;
    int* ways = calloc(n + 1, sizeof(int));
    ways[0] = 1; // the empty prefix of t is picked one way: take nothing
    for (int i = 0; i < m; i++) {
        // Right to left, so ways[j - 1] still holds the count from before this letter of s:
        // sweeping left to right would let one letter be used twice.
        for (int j = n; j >= 1; j--) {
            if (t[j - 1] == s[i]) {
                // Two residues can sum past 2^31 - 1, so add in 64 bits before reducing.
                ways[j] = (int)(((long long)ways[j] + ways[j - 1]) % MOD);
            }
        }
    }
    int result = ways[n];
    free(ways);
    return result;
}

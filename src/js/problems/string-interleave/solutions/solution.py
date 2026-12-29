def is_interleave(s1: str, s2: str, s3: str) -> bool:
    # O(m * n) time, O(n) space. dp[j] says whether the first i letters of s1 and the first j of
    # s2 weave into the first i + j letters of s3; row i only reads row i - 1, so one row is enough.
    m, n = len(s1), len(s2)
    if m + n != len(s3):
        return False
    dp = [True] + [False] * n
    for j in range(1, n + 1):
        dp[j] = dp[j - 1] and s2[j - 1] == s3[j - 1]
    for i in range(1, m + 1):
        a = s1[i - 1]
        dp[0] = dp[0] and a == s3[i - 1]
        for j in range(1, n + 1):
            c = s3[i + j - 1]
            # Before the update dp[j] still holds row i - 1 (last letter from s1); dp[j - 1] is
            # already row i (last letter from s2).
            dp[j] = (dp[j] and a == c) or (dp[j - 1] and s2[j - 1] == c)
    return dp[n]

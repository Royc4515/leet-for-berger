// O(m * n) time, O(n) space. dp[j] says whether the first i letters of s1 and the first j of s2
// weave into the first i + j letters of s3; row i only reads row i - 1, so one row is enough.
func isInterleave(s1 string, s2 string, s3 string) bool {
	m, n := len(s1), len(s2)
	if m+n != len(s3) {
		return false
	}
	dp := make([]bool, n+1)
	dp[0] = true
	for j := 1; j <= n; j++ {
		dp[j] = dp[j-1] && s2[j-1] == s3[j-1]
	}
	for i := 1; i <= m; i++ {
		a := s1[i-1]
		dp[0] = dp[0] && a == s3[i-1]
		for j := 1; j <= n; j++ {
			c := s3[i+j-1]
			// Before the update dp[j] still holds row i - 1 (last letter from s1); dp[j-1] is
			// already row i (last letter from s2).
			dp[j] = (dp[j] && a == c) || (dp[j-1] && s2[j-1] == c)
		}
	}
	return dp[n]
}

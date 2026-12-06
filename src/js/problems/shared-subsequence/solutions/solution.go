// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.go
// O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
func longestCommonSubsequence(text1 string, text2 string) int {
	if len(text2) > len(text1) {
		text1, text2 = text2, text1
	}
	m, n := len(text1), len(text2)
	prev := make([]int, n+1)
	cur := make([]int, n+1)
	for i := 1; i <= m; i++ {
		for j := 1; j <= n; j++ {
			if text1[i-1] == text2[j-1] {
				// A matching last pair extends the best answer for both shorter prefixes.
				cur[j] = prev[j-1] + 1
			} else {
				// One of the two last letters is unused: drop either and keep the better result.
				cur[j] = max(prev[j], cur[j-1])
			}
		}
		prev, cur = cur, prev
	}
	return prev[n]
}

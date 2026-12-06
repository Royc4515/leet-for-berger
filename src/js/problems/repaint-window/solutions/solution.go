// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0424.Longest%20Repeating%20Character%20Replacement/Solution.go
// O(n) time - the window never shrinks, so its final length is the longest valid one seen.
func characterReplacement(s string, k int) int {
	cnt := [26]int{}
	l, mx := 0, 0
	// Input is uppercase ASCII, so byte indexing is safe.
	for r := 0; r < len(s); r++ {
		c := s[r] - 'A'
		cnt[c]++
		mx = max(mx, cnt[c])
		// Too many repaints: slide instead of shrinking. A stale mx is safe because the
		// window only grows again once some letter count beats it.
		if r-l+1-mx > k {
			cnt[s[l]-'A']--
			l++
		}
	}
	return len(s) - l
}

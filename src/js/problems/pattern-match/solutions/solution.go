// O(m * n) time, O(n) space: one DP row over pattern prefixes per letter of s.
func isMatch(s string, p string) bool {
	m, n := len(s), len(p)
	// prev[j]: the letters of s read so far match the first j pattern characters.
	prev := make([]bool, n+1)
	cur := make([]bool, n+1)
	prev[0] = true
	// Before any letter, only "x*" pairs that take nothing can match.
	for j := 2; j <= n; j++ {
		prev[j] = p[j-1] == '*' && prev[j-2]
	}
	for i := 1; i <= m; i++ {
		c := s[i-1]
		cur[0] = false
		for j := 1; j <= n; j++ {
			pc := p[j-1]
			if pc == '*' {
				// Drop the pair, or let it take c and stay available for the letters before c.
				e := p[j-2]
				cur[j] = cur[j-2] || ((e == '.' || e == c) && prev[j])
			} else {
				cur[j] = (pc == '.' || pc == c) && prev[j-1]
			}
		}
		prev, cur = cur, prev
	}
	return prev[n]
}

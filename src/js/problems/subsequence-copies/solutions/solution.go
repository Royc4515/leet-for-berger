// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0115.Distinct%20Subsequences/Solution.go
// O(m * n) time, O(n) space. ways[j] counts the picks of t's first j letters from the letters of s
// seen so far; each letter of s is either skipped or used as the last letter of a pick.
func numDistinct(s string, t string) int {
	const mod = 1_000_000_007
	m, n := len(s), len(t)
	if n > m {
		return 0
	}
	ways := make([]int, n+1)
	ways[0] = 1 // the empty prefix of t is picked one way: take nothing
	for i := 0; i < m; i++ {
		// Right to left, so ways[j-1] still holds the count from before this letter of s:
		// sweeping left to right would let one letter be used twice.
		for j := n; j >= 1; j-- {
			if t[j-1] == s[i] {
				// Reducing every step keeps the sum small even where int is 32-bit.
				ways[j] = (ways[j] + ways[j-1]) % mod
			}
		}
	}
	return ways[n]
}

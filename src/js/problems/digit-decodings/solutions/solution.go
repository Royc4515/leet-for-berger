// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0091.Decode%20Ways/Solution.go
// O(n) time, O(1) space - the last code is one digit or two, so each prefix's count is built from
// the two shorter prefixes; keep just those two.
func numDecodings(s string) int {
	const mod = 1_000_000_007
	before, last := 0, 1 // ways(i - 2), ways(i - 1); ways(0) = 1 for the empty prefix
	for i := 1; i <= len(s); i++ {
		cur := 0
		if s[i-1] != '0' { // a lone 0 is not a letter
			cur = last
		}
		// Check the pair's first digit, not just its value: "06" is 6 but not a code.
		if i > 1 && (s[i-2] == '1' || (s[i-2] == '2' && s[i-1] <= '6')) {
			cur += before
		}
		// Go's int is 64-bit here, but reducing every step keeps it correct on 32-bit targets too.
		before, last = last, cur%mod
	}
	return last
}

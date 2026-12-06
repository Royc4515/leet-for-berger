// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0125.Valid%20Palindrome/Solution.go
// O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
func isPalindrome(s string) bool {
	// The input is ASCII, so indexing bytes is safe and no rune decoding is needed.
	i, j := 0, len(s)-1
	for i < j {
		// Skip ignored characters on one side at a time, so each loop step makes progress.
		if !isAlnum(s[i]) {
			i++
		} else if !isAlnum(s[j]) {
			j--
		} else if toLower(s[i]) != toLower(s[j]) {
			return false
		} else {
			i, j = i+1, j-1
		}
	}
	return true
}

// isAlnum spells out the three ranges: one 'A'..'z' range would also keep [ \ ] ^ _ and the backtick.
func isAlnum(ch byte) bool {
	return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')
}

// toLower folds letters only: '0' and 'P' are also 32 apart.
func toLower(ch byte) byte {
	if ch >= 'A' && ch <= 'Z' {
		return ch + 32
	}
	return ch
}

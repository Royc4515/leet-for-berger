// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0066.Plus%20One/Solution.go
// O(n) - carry from the right; the first digit below 9 absorbs it and nothing to its left changes.
func digitIncrement(digits []int) []int {
	for i := len(digits) - 1; i >= 0; i-- {
		if digits[i] < 9 {
			digits[i]++
			return digits
		}
		digits[i] = 0
	}
	// Every digit was 9, so the number was 10^n - 1 and the answer is 10^n.
	return append([]int{1}, digits...)
}

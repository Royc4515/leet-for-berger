// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0494.Target%20Sum/Solution.go
// The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
// O(n * sum) time, O(sum) space.
func findTargetSumWays(nums []int, target int) int {
	const mod = 1_000_000_007
	total := 0
	for _, x := range nums {
		total += x
	}
	// Too far away, or an odd gap: no sign choice can land on target.
	if target > total || -target > total || (total-target)%2 != 0 {
		return 0
	}
	neg := (total - target) / 2
	ways := make([]int, neg+1)
	ways[0] = 1
	for _, x := range nums {
		// Downward so each number is used at most once; a zero doubles every entry.
		for s := neg; s >= x; s-- {
			ways[s] = (ways[s] + ways[s-x]) % mod
		}
	}
	return ways[neg]
}

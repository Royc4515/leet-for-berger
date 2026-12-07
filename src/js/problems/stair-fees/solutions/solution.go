// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0746.Min%20Cost%20Climbing%20Stairs/Solution.go
// O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
func minCostClimbingStairs(cost []int) int {
	// Iterative rather than memoized recursion: no memo slice, and no deep call chain.
	prev, cur := 0, 0 // best(0) and best(1): starting on stair 0 or 1 is free
	for i := 2; i <= len(cost); i++ {
		prev, cur = cur, min(cur+cost[i-1], prev+cost[i-2])
	}
	return cur // best(n), the position past the last stair
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.go
import "sort"

// Depth-first search over sorted values. Recursing with the same index lets a value repeat, and
// never stepping back to a smaller value builds each multiset exactly once, in order.
func combinationSum(candidates []int, target int) [][]int {
	a := append([]int(nil), candidates...)
	sort.Ints(a)
	// Non-nil so an input with no combination returns [] rather than null.
	ans := [][]int{}
	t := []int{}
	var dfs func(int, int)
	dfs = func(start, left int) {
		if left == 0 {
			// Copy: t's backing array is reused by later appends.
			ans = append(ans, append([]int{}, t...))
			return
		}
		// Sorted, so once one value overshoots, every later one does too.
		for i := start; i < len(a) && a[i] <= left; i++ {
			t = append(t, a[i])
			dfs(i, left-a[i])
			t = t[:len(t)-1]
		}
	}
	dfs(0, target)
	return ans
}

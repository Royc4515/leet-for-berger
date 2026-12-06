// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0064.Minimum%20Path%20Sum/Solution.go
import "math"

// O(m * n) time, O(n) extra space. A cell is entered only from above or from the left, so its
// cheapest cost is its own plus the smaller of those two. Row i only reads row i - 1, so one row
// of answers is enough: best[j] still holds the cell above until it is overwritten.
func minPathSum(grid [][]int) int {
	n := len(grid[0])
	best := make([]int, n)
	// MaxInt stands for "unreachable" on the first row; min picks the left value there before
	// any addition, so it never overflows.
	for j := 1; j < n; j++ {
		best[j] = math.MaxInt
	}
	for _, row := range grid {
		best[0] += row[0]
		for j := 1; j < n; j++ {
			best[j] = min(best[j], best[j-1]) + row[j]
		}
	}
	return best[n-1]
}

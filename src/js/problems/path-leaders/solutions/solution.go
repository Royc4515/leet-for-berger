// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1400-1499/1448.Count%20Good%20Nodes%20in%20Binary%20Tree/Solution.go
import "math"

// O(n) time, O(h) stack. Each call receives the largest value on the path above it as a
// parameter, so every branch has its own copy and a sibling's values never leak in.
func goodNodes(root *TreeNode) int {
	var dfs func(*TreeNode, int) int
	dfs = func(node *TreeNode, above int) int {
		if node == nil {
			return 0
		}
		// A tie with the path maximum still leads, hence >=.
		here := 0
		if node.Val >= above {
			here = 1
		}
		top := max(above, node.Val)
		return here + dfs(node.Left, top) + dfs(node.Right, top)
	}
	// Below every allowed value, so the root always counts.
	return dfs(root, math.MinInt)
}

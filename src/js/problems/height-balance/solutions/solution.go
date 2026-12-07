// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0110.Balanced%20Binary%20Tree/Solution.go
// O(n) time, O(h) stack: one post-order pass returns each subtree's height, or -1 once any node
// inside it is out of balance.
func isBalanced(root *TreeNode) bool {
	var height func(node *TreeNode) int
	height = func(node *TreeNode) int {
		if node == nil {
			return 0
		}
		left := height(node.Left)
		// A broken subtree already settles the answer, so skip the other side.
		if left == -1 {
			return -1
		}
		right := height(node.Right)
		// Check -1 before comparing: -1 against an empty side would look like a difference of 1.
		if right == -1 || left-right > 1 || right-left > 1 {
			return -1
		}
		return 1 + max(left, right)
	}
	return height(root) != -1
}

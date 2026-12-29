// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0236.Lowest%20Common%20Ancestor%20of%20a%20Binary%20Tree/Solution.go
// O(n) time, O(h) stack: each subtree reports the target it holds (or nil); the first node where
// both sides report is the lowest shared ancestor.
func lowestSharedAncestor(root *TreeNode, p int, q int) int {
	var find func(node *TreeNode) *TreeNode
	find = func(node *TreeNode) *TreeNode {
		// A target stops the search: if the other one is below, this node is the answer anyway.
		if node == nil || node.Val == p || node.Val == q {
			return node
		}
		left, right := find(node.Left), find(node.Right)
		if left != nil && right != nil {
			return node
		}
		if left != nil {
			return left
		}
		return right
	}
	return find(root).Val
}

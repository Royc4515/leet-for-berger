// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0226.Invert%20Binary%20Tree/Solution.go
// O(n) time, O(h) stack: mirror both subtrees, then hang each on the other side.
func invertTree(root *TreeNode) *TreeNode {
	if root == nil {
		return nil
	}
	// The tuple assignment evaluates both calls before either pointer changes, so no subtree is lost.
	root.Left, root.Right = invertTree(root.Right), invertTree(root.Left)
	return root
}

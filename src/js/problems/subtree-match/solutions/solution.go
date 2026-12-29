// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0500-0599/0572.Subtree%20of%20Another%20Tree/Solution.go
// O(m * n) time, O(h) stack: every node of root is a candidate top, checked in lock step.
func isSubtree(root *TreeNode, subRoot *TreeNode) bool {
	// Both must end together: a candidate with an extra child below is not a copy.
	var same func(p, q *TreeNode) bool
	same = func(p, q *TreeNode) bool {
		if p == nil || q == nil {
			return p == q
		}
		return p.Val == q.Val && same(p.Left, q.Left) && same(p.Right, q.Right)
	}
	if root == nil {
		return false
	}
	// A failed comparison here says nothing about the nodes below, so keep searching both sides.
	return same(root, subRoot) || isSubtree(root.Left, subRoot) || isSubtree(root.Right, subRoot)
}

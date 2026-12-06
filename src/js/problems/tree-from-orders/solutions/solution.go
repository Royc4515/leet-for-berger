// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0105.Construct%20Binary%20Tree%20from%20Preorder%20and%20Inorder%20Traversal/Solution.go
// O(n) time, O(n) space: map each value to its inorder index once, then split recursively.
func buildTree(preorder []int, inorder []int) *TreeNode {
	// One map lookup per node replaces a scan of inorder, which would make the build O(n^2).
	index := make(map[int]int, len(inorder))
	for i, v := range inorder {
		index[v] = i
	}
	// Builds the subtree whose preorder starts at i and whose inorder is the n values from j.
	var build func(i, j, n int) *TreeNode
	build = func(i, j, n int) *TreeNode {
		if n <= 0 {
			return nil
		}
		k := index[preorder[i]]
		leftSize := k - j
		// The left subtree is the next leftSize values of preorder; the right one follows it.
		left := build(i+1, j, leftSize)
		right := build(i+1+leftSize, k+1, n-1-leftSize)
		return &TreeNode{Val: preorder[i], Left: left, Right: right}
	}
	return build(0, 0, len(preorder))
}

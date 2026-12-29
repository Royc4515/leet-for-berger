# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0226.Invert%20Binary%20Tree/Solution.py
def invert_tree(root: Optional[TreeNode]) -> Optional[TreeNode]:
    # O(n) time, O(h) stack: mirror both subtrees, then hang each on the other side. The height
    # cap (500) keeps this recursion well inside Python's default limit of 1000 frames.
    if root is None:
        return None
    # Both results are computed before either pointer changes, so no subtree is lost.
    left, right = invert_tree(root.left), invert_tree(root.right)
    root.left, root.right = right, left
    return root

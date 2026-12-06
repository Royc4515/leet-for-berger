# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0236.Lowest%20Common%20Ancestor%20of%20a%20Binary%20Tree/Solution.py
def lowest_shared_ancestor(root: Optional[TreeNode], p: int, q: int) -> int:
    # O(n) time, O(h) stack: each subtree reports the target it holds (or None); the first node
    # where both sides report is the lowest shared ancestor. The height cap (500) keeps this
    # recursion well inside Python's default limit of 1000 frames.
    def find(node: Optional[TreeNode]) -> Optional[TreeNode]:
        # A target stops the search: if the other one is below, this node is the answer anyway.
        if node is None or node.val == p or node.val == q:
            return node
        left = find(node.left)
        right = find(node.right)
        if left and right:
            return node
        return left or right

    return find(root).val

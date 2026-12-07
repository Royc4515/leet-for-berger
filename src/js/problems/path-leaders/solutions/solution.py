# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1400-1499/1448.Count%20Good%20Nodes%20in%20Binary%20Tree/Solution.py
def good_nodes(root: Optional[TreeNode]) -> int:
    # O(n) time, O(h) stack. Each call receives the largest value on the path above it as a
    # parameter, so every branch has its own copy and a sibling's values never leak in. The
    # height cap (500) keeps this recursion well inside Python's default limit of 1000 frames.
    def dfs(node: Optional[TreeNode], above: int) -> int:
        if node is None:
            return 0
        # A tie with the path maximum still leads, hence >=.
        here = 1 if node.val >= above else 0
        top = max(above, node.val)
        return here + dfs(node.left, top) + dfs(node.right, top)

    # Below every allowed value, so the root always counts.
    return dfs(root, -10**5)

# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0500-0599/0572.Subtree%20of%20Another%20Tree/Solution.py
def is_subtree(root: Optional[TreeNode], sub_root: Optional[TreeNode]) -> bool:
    # O(m * n) time, O(h) stack: every node of root is a candidate top, checked in lock step. A
    # comparison only walks below its candidate, so the deepest chain of calls is root's height
    # (at most 500), well inside Python's default limit of 1000 frames.
    def same(p: Optional[TreeNode], q: Optional[TreeNode]) -> bool:
        # Both must end together: a candidate with an extra child below is not a copy.
        if p is None or q is None:
            return p is q
        return p.val == q.val and same(p.left, q.left) and same(p.right, q.right)

    if root is None:
        return False
    # A failed comparison here says nothing about the nodes below, so keep searching both sides.
    return same(root, sub_root) or is_subtree(root.left, sub_root) or is_subtree(root.right, sub_root)

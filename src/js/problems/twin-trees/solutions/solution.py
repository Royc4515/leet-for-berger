# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0100.Same%20Tree/Solution.py
def is_same_tree(p: Optional[TreeNode], q: Optional[TreeNode]) -> bool:
    # O(n) time, O(h) stack: twins agree at the root and pair up subtree by subtree. The height
    # cap (500) keeps this recursion well inside Python's default limit of 1000 frames.
    if p is None and q is None:
        return True
    # Exactly one missing means the shapes differ, even if every value seen so far matched.
    if p is None or q is None or p.val != q.val:
        return False
    return is_same_tree(p.left, q.left) and is_same_tree(p.right, q.right)

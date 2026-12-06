# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0105.Construct%20Binary%20Tree%20from%20Preorder%20and%20Inorder%20Traversal/Solution.py
def build_tree(preorder: list[int], inorder: list[int]) -> Optional[TreeNode]:
    # O(n) time, O(n) space: map each value to its inorder index once, then split recursively.
    # The height cap (500) keeps this recursion well inside Python's default limit of 1000 frames.
    # One dict lookup per node replaces inorder.index, which would make the build O(n^2).
    index = {v: i for i, v in enumerate(inorder)}

    def build(i: int, j: int, n: int) -> Optional[TreeNode]:
        # The subtree whose preorder starts at i and whose inorder is the n values from j.
        if n <= 0:
            return None
        k = index[preorder[i]]
        left_size = k - j
        # The left subtree is the next left_size values of preorder; the right one follows it.
        left = build(i + 1, j, left_size)
        right = build(i + 1 + left_size, k + 1, n - 1 - left_size)
        return TreeNode(preorder[i], left, right)

    return build(0, 0, len(preorder))

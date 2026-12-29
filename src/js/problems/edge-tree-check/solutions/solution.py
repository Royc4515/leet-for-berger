# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0261.Graph%20Valid%20Tree/Solution.py
def valid_tree(n: int, edges: list[list[int]]) -> bool:
    # O(n + E alpha(n)) time - a tree on n nodes has exactly n - 1 edges; with that count, it is
    # a tree exactly when no edge closes a cycle, which union-find detects.
    if len(edges) != n - 1:
        return False
    p = list(range(n))
    size = [1] * n

    # Iterative with path halving: a recursive find can go 10^5 deep before compressing.
    def find(x: int) -> int:
        while p[x] != x:
            p[x] = p[p[x]]
            x = p[x]
        return x

    for a, b in edges:
        pa, pb = find(a), find(b)
        if pa == pb:
            return False
        # Union by size keeps every tree shallow.
        if size[pa] < size[pb]:
            pa, pb = pb, pa
        p[pb] = pa
        size[pa] += size[pb]
    # n - 1 merges from n pieces leave exactly one: connected.
    return True

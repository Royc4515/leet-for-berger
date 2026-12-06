def count_components(n: int, edges: list[list[int]]) -> int:
    # O(n + E) in practice - union-find. Iterative find on purpose: a recursive DFS over a
    # 10^5-node path would exceed Python's recursion limit.
    parent = list(range(n))
    size = [1] * n

    def find(x: int) -> int:
        while parent[x] != x:
            # Path halving: point x at its grandparent so later finds take fewer steps.
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    count = n
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            # Same component already: a cycle edge or a duplicate, so no merge.
            continue
        # Union by size keeps every tree's height logarithmic.
        if size[ra] < size[rb]:
            ra, rb = rb, ra
        parent[rb] = ra
        size[ra] += size[rb]
        count -= 1
    return count

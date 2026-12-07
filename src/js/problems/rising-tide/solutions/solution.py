import heapq


def swim_in_water(grid: list[list[int]]) -> int:
    # O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the
    # top-left corner, always through its lowest border cell. The highest elevation taken so far
    # is the earliest time the newest cell can be reached.
    n = len(grid)
    total = n * n
    flat = [v for row in grid for v in row]
    # Elevations are distinct, so an elevation names its cell: the heap holds plain ints.
    pos = [0] * total
    for idx, v in enumerate(flat):
        pos[v] = idx
    seen = bytearray(total)
    seen[0] = 1
    heap = [flat[0]]
    pop, push = heapq.heappop, heapq.heappush
    answer = 0
    while True:
        v = pop(heap)
        if v > answer:
            answer = v
        at = pos[v]
        if at == total - 1:
            return answer
        i, j = divmod(at, n)
        # Up, down, left, right; a row edge stops the left and right moves.
        if i > 0 and not seen[at - n]:
            seen[at - n] = 1
            push(heap, flat[at - n])
        if i + 1 < n and not seen[at + n]:
            seen[at + n] = 1
            push(heap, flat[at + n])
        if j > 0 and not seen[at - 1]:
            seen[at - 1] = 1
            push(heap, flat[at - 1])
        if j + 1 < n and not seen[at + 1]:
            seen[at + 1] = 1
            push(heap, flat[at + 1])

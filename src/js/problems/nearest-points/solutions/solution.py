import heapq


def k_closest(points: list[list[int]], k: int) -> list[list[int]]:
    # O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
    # heapq is a min-heap, so store the negated key (-distance, -x, -y): the root is then the
    # worst kept point, and the tuple order applies the tie rule for free.
    heap: list[tuple[int, int, int]] = []
    for x, y in points:
        key = (-(x * x + y * y), -x, -y)
        if len(heap) < k:
            heapq.heappush(heap, key)
        elif key > heap[0]:
            # Only a point that ranks ahead of the worst kept one can enter the answer.
            heapq.heapreplace(heap, key)
    # Sorting the negated keys descending lists the points nearest first.
    return [[-nx, -ny] for _, nx, ny in sorted(heap, reverse=True)]

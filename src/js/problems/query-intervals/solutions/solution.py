# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1851.Minimum%20Interval%20to%20Include%20Each%20Query/Solution.py
from heapq import heappop, heappush


def min_interval(intervals: list[list[int]], queries: list[int]) -> list[int]:
    # O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
    # interval that has started in a min-heap keyed by size.
    by_left = sorted(intervals)
    order = sorted(range(len(queries)), key=queries.__getitem__)
    answer = [-1] * len(queries)
    heap: list[tuple[int, int]] = []
    i = 0
    for j in order:
        x = queries[j]
        while i < len(by_left) and by_left[i][0] <= x:
            left, right = by_left[i]
            # Both ends are inclusive, hence the + 1.
            heappush(heap, (right - left + 1, right))
            i += 1
        # An interval that ended before x also ended before every later (larger) query.
        while heap and heap[0][1] < x:
            heappop(heap)
        if heap:
            answer[j] = heap[0][0]
    return answer

# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0746.Min%20Cost%20Climbing%20Stairs/Solution.py
def min_cost_climbing_stairs(cost: list[int]) -> int:
    # O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
    # Iterative rather than memoized recursion: 10^5 frames is past Python's recursion limit.
    prev, cur = 0, 0  # best(0) and best(1): starting on stair 0 or 1 is free
    for i in range(2, len(cost) + 1):
        prev, cur = cur, min(cur + cost[i - 1], prev + cost[i - 2])
    return cur  # best(n), the position past the last stair

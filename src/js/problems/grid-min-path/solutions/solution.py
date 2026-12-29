# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0064.Minimum%20Path%20Sum/Solution.py
def min_path_sum(grid: list[list[int]]) -> int:
    # O(m * n) time, O(n) extra space. A cell is entered only from above or from the left, so its
    # cheapest cost is its own plus the smaller of those two. Row i only reads row i - 1, so one
    # row of answers is enough: best[j] still holds the cell above until it is overwritten.
    n = len(grid[0])
    best = [0] + [float("inf")] * (n - 1)
    for row in grid:
        best[0] += row[0]
        for j in range(1, n):
            best[j] = min(best[j], best[j - 1]) + row[j]
    return best[-1]

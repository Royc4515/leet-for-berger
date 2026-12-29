# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0130.Surrounded%20Regions/Solution.py
def fill_enclosed(board: list[str]) -> list[str]:
    # O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
    # interior 'O'. An explicit stack, because one corridor can be ~20,000 cells deep and
    # Python's recursion limit is 1000. Strings are immutable, so work on lists of characters
    # and return the edited board.
    m, n = len(board), len(board[0])
    grid = [list(row) for row in board]
    stack = []

    def mark(i: int, j: int) -> None:
        # '.' marks a safe cell when it is pushed, so no cell enters the stack twice.
        if grid[i][j] == 'O':
            grid[i][j] = '.'
            stack.append((i, j))

    for i in range(m):
        mark(i, 0)
        mark(i, n - 1)
    for j in range(n):
        mark(0, j)
        mark(m - 1, j)
    dirs = (-1, 0, 1, 0, -1)
    while stack:
        r, c = stack.pop()
        for k in range(4):
            x, y = r + dirs[k], c + dirs[k + 1]
            if 0 <= x < m and 0 <= y < n:
                mark(x, y)
    # Whatever the edge flood missed is still 'O', so it is enclosed.
    return [''.join('O' if ch == '.' else 'X' for ch in row) for row in grid]

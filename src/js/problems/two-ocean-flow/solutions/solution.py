from collections import deque


def pacific_atlantic(heights: list[list[int]]) -> list[list[int]]:
    # O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
    # neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
    m, n = len(heights), len(heights[0])

    def climb(starts: list[tuple[int, int]]) -> list[list[bool]]:
        seen = [[False] * n for _ in range(m)]
        queue = deque()
        for r, c in starts:
            if not seen[r][c]:
                seen[r][c] = True
                queue.append((r, c))
        while queue:
            r, c = queue.popleft()
            h = heights[r][c]
            for x, y in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
                # Mark on push, so no cell is queued twice.
                if 0 <= x < m and 0 <= y < n and not seen[x][y] and heights[x][y] >= h:
                    seen[x][y] = True
                    queue.append((x, y))
        return seen

    pacific = climb([(0, c) for c in range(n)] + [(r, 0) for r in range(m)])
    atlantic = climb([(m - 1, c) for c in range(n)] + [(r, n - 1) for r in range(m)])
    # A row-major scan yields the cells already sorted by row, then column.
    return [[r, c] for r in range(m) for c in range(n) if pacific[r][c] and atlantic[r][c]]

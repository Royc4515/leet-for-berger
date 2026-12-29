# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.py
def solve_n_queens(n: int) -> list[list[str]]:
    # O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
    # queen covers it. Trying columns left to right emits the boards in the required order.
    ans = []
    g = [["."] * n for _ in range(n)]
    col = [False] * n
    # r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
    dg = [False] * (n << 1)
    udg = [False] * (n << 1)

    def dfs(i: int) -> None:
        if i == n:
            # Join the rows now: g keeps changing as the search goes on.
            ans.append(["".join(row) for row in g])
            return
        for j in range(n):
            if not (col[j] or dg[i + j] or udg[n - i + j]):
                g[i][j] = "Q"
                col[j] = dg[i + j] = udg[n - i + j] = True
                dfs(i + 1)
                col[j] = dg[i + j] = udg[n - i + j] = False
                g[i][j] = "."

    dfs(0)
    return ans

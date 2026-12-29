# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0131.Palindrome%20Partitioning/Solution.py
def partition(s: str) -> list[list[str]]:
    # O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
    # search tries the shortest next piece first, which emits the answers in the required order.
    n = len(s)
    f = [[True] * n for _ in range(n)]
    # Filled from the right so f[i + 1][j - 1] is ready before f[i][j] reads it.
    for i in range(n - 1, -1, -1):
        for j in range(i + 1, n):
            f[i][j] = s[i] == s[j] and f[i + 1][j - 1]
    ans = []
    t = []

    def dfs(i: int):
        if i == n:
            ans.append(t[:])
            return
        for j in range(i, n):
            if f[i][j]:
                t.append(s[i : j + 1])
                dfs(j + 1)
                t.pop()

    dfs(0)
    return ans

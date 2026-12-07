def is_match(s: str, p: str) -> bool:
    # O(m * n) time, O(n) space. prev[j] says whether the letters of s read so far match the
    # first j pattern characters; each row only reads the row above, so one row is kept.
    n = len(p)
    prev = [False] * (n + 1)
    prev[0] = True
    # Before any letter, only "x*" pairs that take nothing can match.
    for j in range(2, n + 1):
        prev[j] = p[j - 1] == '*' and prev[j - 2]
    for c in s:
        cur = [False] * (n + 1)
        for j in range(1, n + 1):
            pc = p[j - 1]
            if pc == '*':
                # Drop the pair, or let it take c and stay available for the letters before c.
                e = p[j - 2]
                cur[j] = cur[j - 2] or ((e == '.' or e == c) and prev[j])
            else:
                cur[j] = (pc == '.' or pc == c) and prev[j - 1]
        prev = cur
    return prev[n]

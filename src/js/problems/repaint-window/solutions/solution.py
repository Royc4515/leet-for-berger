# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0424.Longest%20Repeating%20Character%20Replacement/Solution.py
def character_replacement(s: str, k: int) -> int:
    # O(n) time - the window never shrinks, so its final length is the longest valid one seen.
    cnt = [0] * 26
    l = mx = 0
    for r, c in enumerate(s):
        i = ord(c) - 65
        cnt[i] += 1
        if cnt[i] > mx:
            mx = cnt[i]
        # Too many repaints: slide instead of shrinking. A stale mx is safe because the
        # window only grows again once some letter count beats it.
        if r - l + 1 - mx > k:
            cnt[ord(s[l]) - 65] -= 1
            l += 1
    return len(s) - l

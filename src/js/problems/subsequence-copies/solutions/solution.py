# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0115.Distinct%20Subsequences/Solution.py
MOD = 1_000_000_007


def num_distinct(s: str, t: str) -> int:
    # O(m * n) time, O(n) space. ways[j] counts the picks of t[:j] from the letters of s seen so
    # far; each letter of s is either skipped or used as the last letter of a pick.
    n = len(t)
    if n > len(s):
        return 0
    ways = [1] + [0] * n  # the empty prefix of t is picked one way: take nothing
    for c in s:
        # Right to left, so ways[j - 1] still holds the count from before this letter of s:
        # sweeping left to right would let one letter be used twice.
        for j in range(n, 0, -1):
            if t[j - 1] == c:
                # Reduce every step: Python would not overflow, but huge ints make the loop crawl.
                ways[j] = (ways[j] + ways[j - 1]) % MOD
    return ways[n]

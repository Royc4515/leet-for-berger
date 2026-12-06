# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.py
def longest_common_subsequence(text1: str, text2: str) -> int:
    # O(m * n) time, O(min(m, n)) space. Columns run over the shorter string, and each row only
    # reads the row above it, so two rows are enough.
    if len(text2) > len(text1):
        text1, text2 = text2, text1
    n = len(text2)
    prev = [0] * (n + 1)
    for a in text1:
        cur = [0] * (n + 1)
        for j, b in enumerate(text2, 1):
            if a == b:
                # A matching last pair extends the best answer for both shorter prefixes.
                cur[j] = prev[j - 1] + 1
            else:
                # One of the two last letters is unused: drop either and keep the better result.
                cur[j] = prev[j] if prev[j] > cur[j - 1] else cur[j - 1]
        prev = cur
    return prev[n]

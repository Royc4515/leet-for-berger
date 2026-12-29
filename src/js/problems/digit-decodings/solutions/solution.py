# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0091.Decode%20Ways/Solution.py
MOD = 1_000_000_007


def num_decodings(s: str) -> int:
    # O(n) time, O(1) space - the last code is one digit or two, so each prefix's count is built
    # from the two shorter prefixes; keep just those two.
    before, last = 0, 1  # ways(i - 2), ways(i - 1); ways(0) = 1 for the empty prefix
    for i, c in enumerate(s, 1):
        cur = last if c != "0" else 0  # a lone 0 is not a letter
        # Check the pair's first digit, not just its value: "06" is 6 but not a code.
        if i > 1 and (s[i - 2] == "1" or (s[i - 2] == "2" and c <= "6")):
            cur += before
        # Reduce every step: Python would not overflow, but huge ints make the loop crawl.
        before, last = last, cur % MOD
    return last

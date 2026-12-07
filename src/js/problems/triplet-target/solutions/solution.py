# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1899.Merge%20Triplets%20to%20Form%20Target%20Triplet/Solution.py
def merge_triplets(triplets: list[list[int]], target: list[int]) -> bool:
    # O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
    # and merging every other one is the best any sequence of merges can do.
    x, y, z = target
    d = e = f = 0
    for a, b, c in triplets:
        # Skip a triplet that overshoots: it would carry the overshoot into every merge.
        if a <= x and b <= y and c <= z:
            d = max(d, a)
            e = max(e, b)
            f = max(f, c)
    return [d, e, f] == target

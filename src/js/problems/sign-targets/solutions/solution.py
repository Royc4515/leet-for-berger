# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0494.Target%20Sum/Solution.py
def find_target_sum_ways(nums: list[int], target: int) -> int:
    # The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
    # O(n * sum) time, O(sum) space.
    mod = 1_000_000_007
    total = sum(nums)
    # Too far away, or an odd gap: no sign choice can land on target.
    if abs(target) > total or (total - target) % 2:
        return 0
    neg = (total - target) // 2
    ways = [0] * (neg + 1)
    ways[0] = 1
    for x in nums:
        # Downward so each number is used at most once; a zero doubles every entry (two signs).
        for s in range(neg, x - 1, -1):
            ways[s] = (ways[s] + ways[s - x]) % mod
    return ways[neg]

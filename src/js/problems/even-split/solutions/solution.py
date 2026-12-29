# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0416.Partition%20Equal%20Subset%20Sum/Solution.py
def can_partition(nums: list[int]) -> bool:
    # O(n * sum) time, O(sum) space. Each group must hold half the total, so an odd total fails
    # and the question becomes subset sum with target half.
    half, odd = divmod(sum(nums), 2)
    if odd:
        return False
    # reach[s] is True when some subset of the numbers seen so far sums to s.
    reach = [False] * (half + 1)
    reach[0] = True
    for x in nums:
        # Downward, so reach[s - x] still means "without x" and x is used at most once.
        for s in range(half, x - 1, -1):
            if reach[s - x]:
                reach[s] = True
    return reach[half]

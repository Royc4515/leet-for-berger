# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0202.Happy%20Number/Solution.py
def is_happy(n: int) -> bool:
    # O(log n) time, O(1) space - the walk of digit-square sums must repeat (every value after the
    # first step is at most 810), so Floyd's fast and slow pointers find the loop without a set.
    def step(x: int) -> int:
        total = 0
        while x:
            x, d = divmod(x, 10)
            total += d * d
        return total

    slow, fast = n, step(n)
    # The fast pointer gains one step per round, so it meets the slow one inside the loop; stopping
    # early at 1 is safe because 1 maps to itself.
    while fast != 1 and slow != fast:
        slow = step(slow)
        fast = step(step(fast))
    return fast == 1

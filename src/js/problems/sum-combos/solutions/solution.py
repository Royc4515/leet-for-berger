# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.py
def combination_sum(candidates: list[int], target: int) -> list[list[int]]:
    # Depth-first search over sorted values. Recursing with the same index lets a value repeat,
    # and never stepping back to a smaller value builds each multiset exactly once, in order.
    a = sorted(candidates)
    ans = []
    t = []

    def dfs(start: int, left: int):
        if left == 0:
            ans.append(t[:])
            return
        for i in range(start, len(a)):
            # Sorted, so once one value overshoots, every later one does too.
            if a[i] > left:
                break
            t.append(a[i])
            dfs(i, left - a[i])
            t.pop()

    dfs(0, target)
    return ans

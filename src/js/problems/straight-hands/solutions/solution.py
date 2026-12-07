# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0846.Hand%20of%20Straights/Solution.py
from collections import Counter


def is_n_straight_hand(hand: list[int], group_size: int) -> bool:
    # O(n log n) time - the smallest card left can only start a group, so that group is forced.
    if len(hand) % group_size:
        return False
    cnt = Counter(hand)
    for x in sorted(cnt):
        c = cnt[x]
        if c == 0:
            continue
        # All c copies of x start their own group, so each next value needs c copies too.
        for y in range(x, x + group_size):
            if cnt[y] < c:
                return False
            cnt[y] -= c
    return True

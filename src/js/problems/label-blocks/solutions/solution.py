# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0763.Partition%20Labels/Solution.py
def partition_labels(s: str) -> list[int]:
    # O(n) time - one pass for each letter's last index, one greedy pass to cut.
    last = {c: i for i, c in enumerate(s)}
    end = start = 0
    sizes = []
    for i, c in enumerate(s):
        # Every letter seen in this block drags its end to that letter's final copy.
        end = max(end, last[c])
        # Reaching the furthest final copy means no letter here appears later: cut now.
        if i == end:
            sizes.append(i - start + 1)
            start = i + 1
    return sizes

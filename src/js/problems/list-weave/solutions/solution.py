# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0143.Reorder%20List/Solution.py
def reorder_list(head: Optional[ListNode]) -> Optional[ListNode]:
    # O(n) time, O(1) space: split at the middle, reverse the back half, weave the two halves.
    if head is None or head.next is None:
        return head
    # fast moves two steps per slow step, so slow stops at the end of the front half
    # (the front half keeps the extra node on an odd length).
    fast = slow = head
    while fast.next and fast.next.next:
        slow = slow.next
        fast = fast.next.next

    # Cut after slow, or the front half still leads into the back half and the weave loops.
    cur = slow.next
    slow.next = None

    # Reverse the back half so its nodes come out in the order the weave needs them.
    pre = None
    while cur:
        t = cur.next
        cur.next = pre
        pre, cur = cur, t

    # Splice one back-half node after each front-half node; the back half is never longer.
    cur = head
    while pre:
        t = pre.next
        pre.next = cur.next
        cur.next = pre
        cur, pre = pre.next, t
    # The head node never moves, so it is still the head.
    return head

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0143.Reorder%20List/Solution.ts
// O(n) time, O(1) space: split at the middle, reverse the back half, weave the two halves.
function reorderList(head: ListNode | null): ListNode | null {
  if (!head || !head.next) {
    return head;
  }
  // fast moves two steps per slow step, so slow stops at the end of the front half
  // (the front half keeps the extra node on an odd length).
  let slow: ListNode = head;
  let fast: ListNode = head;
  while (fast.next && fast.next.next) {
    slow = slow.next!;
    fast = fast.next.next;
  }

  // Cut after slow, or the front half still leads into the back half and the weave loops.
  let cur: ListNode | null = slow.next;
  slow.next = null;

  // Reverse the back half so its nodes come out in the order the weave needs them.
  let pre: ListNode | null = null;
  while (cur) {
    const t: ListNode | null = cur.next;
    cur.next = pre;
    pre = cur;
    cur = t;
  }

  // Splice one back-half node after each front-half node; the back half is never longer.
  let left: ListNode = head;
  while (pre) {
    const t: ListNode | null = pre.next;
    pre.next = left.next;
    left.next = pre;
    left = pre.next!;
    pre = t;
  }
  // The head node never moves, so it is still the head.
  return head;
}

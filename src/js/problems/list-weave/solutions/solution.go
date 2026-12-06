// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0143.Reorder%20List/Solution.go
// O(n) time, O(1) space: split at the middle, reverse the back half, weave the two halves.
func reorderList(head *ListNode) *ListNode {
	if head == nil || head.Next == nil {
		return head
	}
	// fast moves two steps per slow step, so slow stops at the end of the front half
	// (the front half keeps the extra node on an odd length).
	fast, slow := head, head
	for fast.Next != nil && fast.Next.Next != nil {
		slow, fast = slow.Next, fast.Next.Next
	}

	// Cut after slow, or the front half still leads into the back half and the weave loops.
	cur := slow.Next
	slow.Next = nil

	// Reverse the back half so its nodes come out in the order the weave needs them.
	var pre *ListNode
	for cur != nil {
		t := cur.Next
		cur.Next = pre
		pre, cur = cur, t
	}

	// Splice one back-half node after each front-half node; the back half is never longer.
	cur = head
	for pre != nil {
		t := pre.Next
		pre.Next = cur.Next
		cur.Next = pre
		cur, pre = pre.Next, t
	}
	// The head node never moves, so it is still the head.
	return head
}

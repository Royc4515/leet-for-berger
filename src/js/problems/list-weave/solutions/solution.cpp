// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0143.Reorder%20List/Solution.cpp
class Solution {
public:
    // O(n) time, O(1) space: split at the middle, reverse the back half, weave the two halves.
    ListNode* reorderList(ListNode* head) {
        if (!head || !head->next) {
            return head;
        }
        // fast moves two steps per slow step, so slow stops at the end of the front half
        // (the front half keeps the extra node on an odd length).
        ListNode* fast = head;
        ListNode* slow = head;
        while (fast->next && fast->next->next) {
            slow = slow->next;
            fast = fast->next->next;
        }

        // Cut after slow, or the front half still leads into the back half and the weave loops.
        ListNode* cur = slow->next;
        slow->next = nullptr;

        // Reverse the back half so its nodes come out in the order the weave needs them.
        ListNode* pre = nullptr;
        while (cur) {
            ListNode* t = cur->next;
            cur->next = pre;
            pre = cur;
            cur = t;
        }

        // Splice one back-half node after each front-half node; the back half is never longer.
        cur = head;
        while (pre) {
            ListNode* t = pre->next;
            pre->next = cur->next;
            cur->next = pre;
            cur = pre->next;
            pre = t;
        }
        // The head node never moves, so it is still the head.
        return head;
    }
};

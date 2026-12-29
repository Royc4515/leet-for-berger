// O(n) time, O(1) space: split at the middle, reverse the back half, weave the two halves.
struct ListNode* reorderList(struct ListNode* head) {
    if (head == NULL || head->next == NULL) return head;
    // fast moves two steps per slow step, so slow stops at the end of the front half
    // (the front half keeps the extra node on an odd length).
    struct ListNode* slow = head;
    struct ListNode* fast = head;
    while (fast->next && fast->next->next) {
        slow = slow->next;
        fast = fast->next->next;
    }

    // Cut after slow, or the front half still leads into the back half and the weave loops.
    struct ListNode* cur = slow->next;
    slow->next = NULL;

    // Reverse the back half so its nodes come out in the order the weave needs them.
    struct ListNode* pre = NULL;
    while (cur) {
        struct ListNode* t = cur->next;
        cur->next = pre;
        pre = cur;
        cur = t;
    }

    // Splice one back-half node after each front-half node; the back half is never longer.
    cur = head;
    while (pre) {
        struct ListNode* t = pre->next;
        pre->next = cur->next;
        cur->next = pre;
        cur = pre->next;
        pre = t;
    }
    // The head node never moves, so it is still the head.
    return head;
}

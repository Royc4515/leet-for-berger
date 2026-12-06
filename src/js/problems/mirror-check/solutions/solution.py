# Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0125.Valid%20Palindrome/Solution.py
def is_palindrome(s: str) -> bool:
    # O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
    i, j = 0, len(s) - 1
    while i < j:
        # Skip ignored characters on one side at a time, so each loop step makes progress.
        # isalnum is Unicode-aware, which is safe here because the input is printable ASCII.
        if not s[i].isalnum():
            i += 1
        elif not s[j].isalnum():
            j -= 1
        elif s[i].lower() != s[j].lower():
            return False
        else:
            i, j = i + 1, j - 1
    return True

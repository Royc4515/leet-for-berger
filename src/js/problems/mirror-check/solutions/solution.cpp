// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0125.Valid%20Palindrome/Solution.cpp
class Solution {
public:
    // O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
    bool isPalindrome(string s) {
        // int, not size_t: for a one-character string j starts at 0 and the loop must not underflow.
        int i = 0, j = (int)s.size() - 1;
        while (i < j) {
            // unsigned char: the ctype functions are undefined for negative char values.
            unsigned char a = s[i], b = s[j];
            // Skip ignored characters on one side at a time, so each loop step makes progress.
            if (!isalnum(a)) {
                ++i;
            } else if (!isalnum(b)) {
                --j;
            } else if (tolower(a) != tolower(b)) {
                return false;
            } else {
                ++i;
                --j;
            }
        }
        return true;
    }
};

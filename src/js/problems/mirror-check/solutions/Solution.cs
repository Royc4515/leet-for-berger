// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0125.Valid%20Palindrome/Solution.cs
public class Solution {
    // O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
    public bool IsPalindrome(string s) {
        int i = 0, j = s.Length - 1;
        while (i < j) {
            // Skip ignored characters on one side at a time, so each loop step makes progress.
            // IsLetterOrDigit is Unicode-aware, which is safe here because the input is printable ASCII.
            if (!char.IsLetterOrDigit(s[i])) {
                ++i;
            } else if (!char.IsLetterOrDigit(s[j])) {
                --j;
            } else if (char.ToLowerInvariant(s[i]) != char.ToLowerInvariant(s[j])) {
                return false;
            } else {
                ++i;
                --j;
            }
        }
        return true;
    }
}

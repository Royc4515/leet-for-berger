// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0091.Decode%20Ways/Solution.cs
public class Solution {
    private const int Mod = 1_000_000_007;

    // O(n) time, O(1) space - the last code is one digit or two, so each prefix's count is built
    // from the two shorter prefixes; keep just those two.
    public int NumDecodings(string s) {
        int before = 0; // ways(i - 2)
        int last = 1; // ways(i - 1); ways(0) = 1 for the empty prefix
        for (int i = 1; i <= s.Length; ++i) {
            char c = s[i - 1];
            long cur = c != '0' ? last : 0; // a lone 0 is not a letter
            // Check the pair's first digit, not just its value: "06" is 6 but not a code.
            if (i > 1 && (s[i - 2] == '1' || (s[i - 2] == '2' && c <= '6'))) {
                // Two residues can sum past 2^31 - 1, so add in long before reducing.
                cur += before;
            }
            before = last;
            last = (int)(cur % Mod);
        }
        return last;
    }
}

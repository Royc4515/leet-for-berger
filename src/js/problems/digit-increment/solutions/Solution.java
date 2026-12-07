// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0066.Plus%20One/Solution.java
class Solution {
    // O(n) - carry from the right; the first digit below 9 absorbs it and nothing to its left changes.
    public int[] digitIncrement(int[] digits) {
        int n = digits.length;
        for (int i = n - 1; i >= 0; i--) {
            if (digits[i] < 9) {
                digits[i]++;
                return digits;
            }
            digits[i] = 0;
        }
        // Every digit was 9, so the answer is 10^n: a fresh array is already all zeros after the 1.
        int[] out = new int[n + 1];
        out[0] = 1;
        return out;
    }
}

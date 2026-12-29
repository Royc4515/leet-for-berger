public class Solution {
    // O(n) - carry from the right; the first digit below 9 absorbs it and nothing to its left changes.
    public int[] DigitIncrement(int[] digits) {
        int n = digits.Length;
        for (int i = n - 1; i >= 0; i--) {
            if (digits[i] < 9) {
                digits[i]++;
                return digits;
            }
            digits[i] = 0;
        }
        // Every digit was 9, so the answer is 10^n: a fresh array is already all zeros after the 1.
        int[] result = new int[n + 1];
        result[0] = 1;
        return result;
    }
}

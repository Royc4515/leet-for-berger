// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0066.Plus%20One/Solution.js
/**
 * O(n) - carry from the right; the first digit below 9 absorbs it and nothing to its left changes.
 * @param {number[]} digits
 * @return {number[]}
 */
function digitIncrement(digits) {
  for (let i = digits.length - 1; i >= 0; i--) {
    if (digits[i] < 9) {
      digits[i]++;
      return digits;
    }
    digits[i] = 0;
  }
  // Every digit was 9, so the number was 10^n - 1 and the answer is 10^n.
  digits.unshift(1);
  return digits;
}

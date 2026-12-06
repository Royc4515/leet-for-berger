// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0091.Decode%20Ways/Solution.ts
/**
 * O(n) time, O(1) space - the last code is one digit or two, so each prefix's count is built from
 * the two shorter prefixes; keep just those two.
 * @param {string} s
 * @return {number}
 */
function numDecodings(s) {
  const MOD = 1000000007;
  let before = 0; // ways(i - 2)
  let last = 1; // ways(i - 1); ways(0) = 1 for the empty prefix
  for (let i = 1; i <= s.length; ++i) {
    let cur = s[i - 1] !== '0' ? last : 0; // a lone 0 is not a letter
    // Check the pair's first digit, not just its value: "06" is 6 but not a code.
    if (i > 1 && (s[i - 2] === '1' || (s[i - 2] === '2' && s[i - 1] <= '6'))) cur += before;
    before = last;
    // Reduce every step: unreduced counts lose precision past 2^53 within about 80 digits.
    last = cur % MOD;
  }
  return last;
}

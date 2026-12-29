// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0125.Valid%20Palindrome/Solution.ts
// O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
function isPalindrome(s: string): boolean {
  // Not /\w/: it also matches '_', which the statement ignores.
  const keep = (c: number): boolean => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  // Only letters fold: '0' and 'P' are also 32 apart, so folding digits would match them.
  const fold = (c: number): number => (c >= 65 && c <= 90 ? c + 32 : c);
  let i = 0;
  let j = s.length - 1;
  while (i < j) {
    const a = s.charCodeAt(i);
    const b = s.charCodeAt(j);
    // Skip ignored characters on one side at a time, so each loop step makes progress.
    if (!keep(a)) i++;
    else if (!keep(b)) j--;
    else if (fold(a) !== fold(b)) return false;
    else {
      i++;
      j--;
    }
  }
  return true;
}

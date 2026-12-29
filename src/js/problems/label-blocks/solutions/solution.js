// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0763.Partition%20Labels/Solution.js
/**
 * O(n) time - one pass for each letter's last index, one greedy pass to cut.
 * @param {string} s
 * @return {number[]}
 */
function partitionLabels(s) {
  // Lowercase letters only, so a 26-slot table replaces a hash map.
  const last = new Int32Array(26);
  for (let i = 0; i < s.length; i++) last[s.charCodeAt(i) - 97] = i;
  const sizes = [];
  for (let i = 0, start = 0, end = 0; i < s.length; i++) {
    // Every letter seen in this block drags its end to that letter's final copy.
    end = Math.max(end, last[s.charCodeAt(i) - 97]);
    // Reaching the furthest final copy means no letter here appears later: cut now.
    if (i === end) {
      sizes.push(i - start + 1);
      start = i + 1;
    }
  }
  return sizes;
}

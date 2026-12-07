// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1899.Merge%20Triplets%20to%20Form%20Target%20Triplet/Solution.ts
/**
 * O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
 * and merging every other one is the best any sequence of merges can do.
 * @param {number[][]} triplets
 * @param {number[]} target
 * @return {boolean}
 */
function mergeTriplets(triplets, target) {
  const [x, y, z] = target;
  let d = 0;
  let e = 0;
  let f = 0;
  for (const [a, b, c] of triplets) {
    // Skip a triplet that overshoots: it would carry the overshoot into every merge.
    if (a <= x && b <= y && c <= z) {
      d = Math.max(d, a);
      e = Math.max(e, b);
      f = Math.max(f, c);
    }
  }
  return d === x && e === y && f === z;
}

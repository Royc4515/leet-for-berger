// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0846.Hand%20of%20Straights/Solution.ts
/**
 * O(n log n) time - the smallest card left can only start a group, so that group is forced.
 * @param {number[]} hand
 * @param {number} groupSize
 * @return {boolean}
 */
function isNStraightHand(hand, groupSize) {
  if (hand.length % groupSize !== 0) return false;
  const cnt = new Map();
  for (const x of hand) cnt.set(x, (cnt.get(x) ?? 0) + 1);
  // Distinct values in ascending order: each one is the smallest card left when we reach it.
  const keys = [...cnt.keys()].sort((a, b) => a - b);
  for (const x of keys) {
    const c = cnt.get(x);
    if (c === 0) continue;
    // All c copies of x start their own group, so each next value needs c copies too.
    for (let y = x; y < x + groupSize; y++) {
      const have = cnt.get(y) ?? 0;
      if (have < c) return false;
      cnt.set(y, have - c);
    }
  }
  return true;
}

// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0746.Min%20Cost%20Climbing%20Stairs/Solution.ts
// O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
function minCostClimbingStairs(cost: number[]): number {
  // Iterative rather than memoized recursion: 10^5 frames can overflow the call stack.
  let prev = 0; // best(0): starting on stair 0 is free
  let cur = 0; // best(1): so is starting on stair 1
  for (let i = 2; i <= cost.length; i++) {
    [prev, cur] = [cur, Math.min(cur + cost[i - 1], prev + cost[i - 2])];
  }
  return cur; // best(n), the position past the last stair
}

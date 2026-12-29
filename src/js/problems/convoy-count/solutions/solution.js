// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0853.Car%20Fleet/Solution.ts
/**
 * O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
 * strictly later than the convoy ahead, otherwise it catches that convoy by the target.
 * @param {number} target
 * @param {number[]} position
 * @param {number[]} speed
 * @return {number}
 */
function carFleet(target, position, speed) {
  const order = position.map((_, i) => i).sort((a, b) => position[b] - position[a]);
  let convoys = 0;
  // Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
  let leadDist = 0;
  let leadSpeed = 1;
  for (const i of order) {
    const dist = target - position[i];
    // Cross-multiplied instead of divided: the products stay below 2^53, so this is exact.
    if (dist * leadSpeed > leadDist * speed[i]) {
      convoys++;
      leadDist = dist;
      leadSpeed = speed[i];
    }
  }
  return convoys;
}

/**
 * O(n) time - a start that runs dry at station i rules out every station up to i.
 * @param {number[]} gas
 * @param {number[]} cost
 * @return {number}
 */
function canCompleteCircuit(gas, cost) {
  let total = 0;
  let tank = 0;
  let start = 0;
  for (let i = 0; i < gas.length; i++) {
    const d = gas[i] - cost[i];
    total += d;
    tank += d;
    if (tank < 0) {
      // Every station since `start` was reached with fuel to spare and still failed here,
      // so starting at one of them with an empty tank fails too.
      start = i + 1;
      tank = 0;
    }
  }
  // The scan only proves the stretch from `start` to the end; the total proves the wrap-around.
  return total >= 0 ? start : -1;
}

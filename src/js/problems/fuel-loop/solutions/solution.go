// O(n) time - a start that runs dry at station i rules out every station up to i.
func canCompleteCircuit(gas []int, cost []int) int {
	total, tank, start := 0, 0, 0
	for i := range gas {
		d := gas[i] - cost[i]
		total += d
		tank += d
		if tank < 0 {
			// Every station since `start` was reached with fuel to spare and still failed here,
			// so starting at one of them with an empty tank fails too.
			start = i + 1
			tank = 0
		}
	}
	// The scan only proves the stretch from `start` to the end; the total proves the wrap-around.
	if total < 0 {
		return -1
	}
	return start
}

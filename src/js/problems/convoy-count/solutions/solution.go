// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0853.Car%20Fleet/Solution.go
import "sort"

// O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
// strictly later than the convoy ahead, otherwise it catches that convoy by the target.
func carFleet(target int, position []int, speed []int) int {
	order := make([]int, len(position))
	for i := range order {
		order[i] = i
	}
	sort.Slice(order, func(a, b int) bool { return position[order[a]] > position[order[b]] })
	convoys := 0
	// Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
	// Go's int is 64-bit, so the products (up to 10^12) do not overflow.
	leadDist, leadSpeed := 0, 1
	for _, i := range order {
		dist := target - position[i]
		// Cross-multiplied instead of divided: exact, so equal times stay equal.
		if dist*leadSpeed > leadDist*speed[i] {
			convoys++
			leadDist, leadSpeed = dist, speed[i]
		}
	}
	return convoys
}

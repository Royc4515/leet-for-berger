// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0846.Hand%20of%20Straights/Solution.go
import "sort"

// O(n log n) time - the smallest card left can only start a group, so that group is forced.
func isNStraightHand(hand []int, groupSize int) bool {
	if len(hand)%groupSize != 0 {
		return false
	}
	cnt := map[int]int{}
	for _, x := range hand {
		cnt[x]++
	}
	// Distinct values in ascending order: each one is the smallest card left when we reach it.
	keys := make([]int, 0, len(cnt))
	for x := range cnt {
		keys = append(keys, x)
	}
	sort.Ints(keys)
	for _, x := range keys {
		c := cnt[x]
		if c == 0 {
			continue
		}
		// All c copies of x start their own group, so each next value needs c copies too.
		for y := x; y < x+groupSize; y++ {
			if cnt[y] < c {
				return false
			}
			cnt[y] -= c
		}
	}
	return true
}

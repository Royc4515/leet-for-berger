// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1899.Merge%20Triplets%20to%20Form%20Target%20Triplet/Solution.go
// O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
// and merging every other one is the best any sequence of merges can do.
func mergeTriplets(triplets [][]int, target []int) bool {
	x, y, z := target[0], target[1], target[2]
	d, e, f := 0, 0, 0
	for _, t := range triplets {
		a, b, c := t[0], t[1], t[2]
		// Skip a triplet that overshoots: it would carry the overshoot into every merge.
		if a <= x && b <= y && c <= z {
			d = max(d, a)
			e = max(e, b)
			f = max(f, c)
		}
	}
	return d == x && e == y && f == z
}

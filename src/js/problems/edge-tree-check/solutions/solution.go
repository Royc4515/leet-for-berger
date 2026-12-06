// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0261.Graph%20Valid%20Tree/Solution.go
// O(n + E alpha(n)) time - a tree on n nodes has exactly n - 1 edges; with that count, it is
// a tree exactly when no edge closes a cycle, which union-find detects.
func validTree(n int, edges [][]int) bool {
	if len(edges) != n-1 {
		return false
	}
	p := make([]int, n)
	size := make([]int, n)
	for i := range p {
		p[i] = i
		size[i] = 1
	}
	// Iterative with path halving: a recursive find can go 10^5 deep before compressing.
	find := func(x int) int {
		for p[x] != x {
			p[x] = p[p[x]]
			x = p[x]
		}
		return x
	}
	for _, e := range edges {
		pa, pb := find(e[0]), find(e[1])
		if pa == pb {
			return false
		}
		// Union by size keeps every tree shallow.
		if size[pa] < size[pb] {
			pa, pb = pb, pa
		}
		p[pb] = pa
		size[pa] += size[pb]
	}
	// n - 1 merges from n pieces leave exactly one: connected.
	return true
}

// O(n + E) in practice - union-find. Iterative find, so a 10^5-node path needs no deep recursion.
func countComponents(n int, edges [][]int) int {
	parent := make([]int, n)
	size := make([]int, n)
	for i := range parent {
		parent[i] = i
		size[i] = 1
	}
	find := func(x int) int {
		for parent[x] != x {
			// Path halving: point x at its grandparent so later finds take fewer steps.
			parent[x] = parent[parent[x]]
			x = parent[x]
		}
		return x
	}
	count := n
	for _, e := range edges {
		ra, rb := find(e[0]), find(e[1])
		// Same component already: a cycle edge or a duplicate, so no merge.
		if ra == rb {
			continue
		}
		// Union by size keeps every tree's height logarithmic.
		if size[ra] < size[rb] {
			ra, rb = rb, ra
		}
		parent[rb] = ra
		size[ra] += size[rb]
		count--
	}
	return count
}

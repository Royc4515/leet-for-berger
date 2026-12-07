import (
	"container/heap"
	"sort"
)

// less is the statement's order: squared distance, then x, then y. A strict order, so ties at
// the cut-off follow the rule.
func less(a, b []int) bool {
	da, db := a[0]*a[0]+a[1]*a[1], b[0]*b[0]+b[1]*b[1]
	if da != db {
		return da < db
	}
	if a[0] != b[0] {
		return a[0] < b[0]
	}
	return a[1] < b[1]
}

// worstFirst is a max-heap under less: the root is the worst kept point.
type worstFirst [][]int

func (h worstFirst) Len() int           { return len(h) }
func (h worstFirst) Less(i, j int) bool { return less(h[j], h[i]) }
func (h worstFirst) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *worstFirst) Push(x any)        { *h = append(*h, x.([]int)) }
func (h *worstFirst) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

// O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
func kClosest(points [][]int, k int) [][]int {
	h := make(worstFirst, 0, k)
	for _, p := range points {
		if h.Len() < k {
			heap.Push(&h, p)
		} else if less(p, h[0]) {
			// Only a point that ranks ahead of the worst kept one can enter the answer.
			h[0] = p
			heap.Fix(&h, 0)
		}
	}
	// The heap is in heap order, not answer order: one final sort of k points.
	out := [][]int(h)
	sort.Slice(out, func(i, j int) bool { return less(out[i], out[j]) })
	return out
}

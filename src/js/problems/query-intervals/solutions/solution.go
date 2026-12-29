// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1851.Minimum%20Interval%20to%20Include%20Each%20Query/Solution.go
import (
	"container/heap"
	"sort"
)

// O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
// interval that has started in a min-heap keyed by size.
func minInterval(intervals [][]int, queries []int) []int {
	byLeft := append([][]int(nil), intervals...)
	sort.Slice(byLeft, func(a, b int) bool { return byLeft[a][0] < byLeft[b][0] })
	order := make([]int, len(queries))
	answer := make([]int, len(queries))
	for j := range order {
		order[j] = j
		answer[j] = -1
	}
	sort.Slice(order, func(a, b int) bool { return queries[order[a]] < queries[order[b]] })
	h := &sizeHeap{}
	i := 0
	for _, j := range order {
		x := queries[j]
		for i < len(byLeft) && byLeft[i][0] <= x {
			// Both ends are inclusive, hence the + 1.
			heap.Push(h, span{byLeft[i][1] - byLeft[i][0] + 1, byLeft[i][1]})
			i++
		}
		// An interval that ended before x also ended before every later (larger) query.
		for h.Len() > 0 && (*h)[0].right < x {
			heap.Pop(h)
		}
		if h.Len() > 0 {
			answer[j] = (*h)[0].size
		}
	}
	return answer
}

type span struct{ size, right int }

// sizeHeap is a min-heap of spans by size, through container/heap.
type sizeHeap []span

func (h sizeHeap) Len() int           { return len(h) }
func (h sizeHeap) Less(a, b int) bool { return h[a].size < h[b].size }
func (h sizeHeap) Swap(a, b int)      { h[a], h[b] = h[b], h[a] }
func (h *sizeHeap) Push(v any)        { *h = append(*h, v.(span)) }
func (h *sizeHeap) Pop() any {
	old := *h
	v := old[len(old)-1]
	*h = old[:len(old)-1]
	return v
}

import "container/heap"

// intHeap is a min-heap of elevations.
type intHeap []int

func (h intHeap) Len() int            { return len(h) }
func (h intHeap) Less(i, j int) bool  { return h[i] < h[j] }
func (h intHeap) Swap(i, j int)       { h[i], h[j] = h[j], h[i] }
func (h *intHeap) Push(x interface{}) { *h = append(*h, x.(int)) }
func (h *intHeap) Pop() interface{} {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

// O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the top-left
// corner, always through its lowest border cell. The highest elevation taken so far is the
// earliest time the newest cell can be reached.
func swimInWater(grid [][]int) int {
	n := len(grid)
	total := n * n
	// Elevations are distinct, so an elevation names its cell: the heap holds plain ints.
	pos := make([]int, total)
	for i, row := range grid {
		for j, v := range row {
			pos[v] = i*n + j
		}
	}
	seen := make([]bool, total)
	seen[0] = true
	h := &intHeap{grid[0][0]}
	dirs := [4][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}}
	answer := 0
	for {
		v := heap.Pop(h).(int)
		if v > answer {
			answer = v
		}
		at := pos[v]
		if at == total-1 {
			return answer
		}
		i, j := at/n, at%n
		for _, d := range dirs {
			x, y := i+d[0], j+d[1]
			// A cell is marked when pushed: its key is its own elevation, which never improves.
			if x >= 0 && x < n && y >= 0 && y < n && !seen[x*n+y] {
				seen[x*n+y] = true
				heap.Push(h, grid[x][y])
			}
		}
	}
}

// O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
// neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
func pacificAtlantic(heights [][]int) [][]int {
	m, n := len(heights), len(heights[0])
	dirs := [4][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}}
	climb := func(starts []int) []bool {
		seen := make([]bool, m*n)
		// Each cell is queued at most once (marked on push), so a slice used as a queue is enough.
		queue := make([]int, 0, m*n)
		for _, s := range starts {
			if !seen[s] {
				seen[s] = true
				queue = append(queue, s)
			}
		}
		for head := 0; head < len(queue); head++ {
			r, c := queue[head]/n, queue[head]%n
			for _, d := range dirs {
				x, y := r+d[0], c+d[1]
				if x < 0 || x >= m || y < 0 || y >= n || seen[x*n+y] || heights[x][y] < heights[r][c] {
					continue
				}
				seen[x*n+y] = true
				queue = append(queue, x*n+y)
			}
		}
		return seen
	}
	pacific := make([]int, 0, m+n)
	atlantic := make([]int, 0, m+n)
	for c := 0; c < n; c++ {
		pacific = append(pacific, c)
		atlantic = append(atlantic, (m-1)*n+c)
	}
	for r := 0; r < m; r++ {
		pacific = append(pacific, r*n)
		atlantic = append(atlantic, r*n+n-1)
	}
	a, b := climb(pacific), climb(atlantic)
	// A row-major scan yields the cells already sorted by row, then column.
	out := [][]int{}
	for i := 0; i < m*n; i++ {
		if a[i] && b[i] {
			out = append(out, []int{i / n, i % n})
		}
	}
	return out
}

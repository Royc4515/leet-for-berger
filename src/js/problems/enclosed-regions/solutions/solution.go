// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0130.Surrounded%20Regions/Solution.go
// O(m * n) time - flood once from the 'O' cells on the edge instead of searching from every
// interior 'O'. An explicit stack keeps memory flat on a ~20,000-cell corridor. Strings are
// immutable, so work on byte slices and return the edited board.
func fillEnclosed(board []string) []string {
	m, n := len(board), len(board[0])
	grid := make([][]byte, m)
	for i := range board {
		grid[i] = []byte(board[i])
	}
	stack := []int{}
	// '.' marks a safe cell when it is pushed, so no cell enters the stack twice.
	mark := func(i, j int) {
		if grid[i][j] == 'O' {
			grid[i][j] = '.'
			stack = append(stack, i*n+j)
		}
	}
	for i := 0; i < m; i++ {
		mark(i, 0)
		mark(i, n-1)
	}
	for j := 0; j < n; j++ {
		mark(0, j)
		mark(m-1, j)
	}
	dirs := [5]int{-1, 0, 1, 0, -1}
	for len(stack) > 0 {
		cell := stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		r, c := cell/n, cell%n
		for k := 0; k < 4; k++ {
			x, y := r+dirs[k], c+dirs[k+1]
			if x >= 0 && x < m && y >= 0 && y < n {
				mark(x, y)
			}
		}
	}
	// Whatever the edge flood missed is still 'O', so it is enclosed.
	ans := make([]string, m)
	for i, row := range grid {
		for j, ch := range row {
			if ch == '.' {
				row[j] = 'O'
			} else {
				row[j] = 'X'
			}
		}
		ans[i] = string(row)
	}
	return ans
}

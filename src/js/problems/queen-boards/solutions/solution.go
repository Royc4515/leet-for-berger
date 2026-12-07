// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0051.N-Queens/Solution.go
// O(n!) time in the worst case - one queen per row, and a column is tried only when no earlier
// queen covers it. Trying columns left to right emits the boards in the required order.
func solveNQueens(n int) [][]string {
	ans := [][]string{}
	col := make([]bool, n)
	// r + c is constant along one diagonal, r - c + n along the other (shifted to stay >= 0).
	dg := make([]bool, n<<1)
	udg := make([]bool, n<<1)
	t := make([][]byte, n)
	for i := range t {
		t[i] = make([]byte, n)
		for j := range t[i] {
			t[i][j] = '.'
		}
	}
	var dfs func(int)
	dfs = func(i int) {
		if i == n {
			// string(...) copies the bytes, so later changes to t do not reach the recorded board.
			board := make([]string, n)
			for r := range t {
				board[r] = string(t[r])
			}
			ans = append(ans, board)
			return
		}
		for j := 0; j < n; j++ {
			if col[j] || dg[i+j] || udg[n-i+j] {
				continue
			}
			col[j], dg[i+j], udg[n-i+j] = true, true, true
			t[i][j] = 'Q'
			dfs(i + 1)
			t[i][j] = '.'
			col[j], dg[i+j], udg[n-i+j] = false, false, false
		}
	}
	dfs(0)
	return ans
}

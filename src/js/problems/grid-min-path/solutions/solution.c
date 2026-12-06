// O(m * n) time, O(n) extra space. A cell is entered only from above or from the left, so its
// cheapest cost is its own plus the smaller of those two. Row i only reads row i - 1, so one row
// of answers is enough: best[j] still holds the cell above until it is overwritten.
int minPathSum(int** grid, int gridSize, int* gridColSize) {
    int n = gridColSize[0];
    int* best = malloc(sizeof(int) * n);
    // The first row has no cell above, so each cell there is reached only from its left.
    best[0] = grid[0][0];
    for (int j = 1; j < n; j++) best[j] = best[j - 1] + grid[0][j];
    for (int i = 1; i < gridSize; i++) {
        best[0] += grid[i][0];
        for (int j = 1; j < n; j++) best[j] = (best[j] < best[j - 1] ? best[j] : best[j - 1]) + grid[i][j];
    }
    int answer = best[n - 1];
    free(best);
    return answer;
}

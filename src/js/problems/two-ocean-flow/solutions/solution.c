// One climb from the given border cells: seen[i] = 1 for every cell whose water reaches them.
static char* climb(int** heights, int m, int n, const int* starts, int count) {
    char* seen = calloc(m * n, 1);
    // Each cell is queued at most once (marked on push), so m * n slots are enough.
    int* queue = malloc(sizeof(int) * m * n);
    int tail = 0;
    for (int k = 0; k < count; k++) {
        if (!seen[starts[k]]) {
            seen[starts[k]] = 1;
            queue[tail++] = starts[k];
        }
    }
    const int dirs[4][2] = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
    for (int head = 0; head < tail; head++) {
        int r = queue[head] / n, c = queue[head] % n;
        for (int d = 0; d < 4; d++) {
            int x = r + dirs[d][0], y = c + dirs[d][1];
            if (x < 0 || x >= m || y < 0 || y >= n || seen[x * n + y] || heights[x][y] < heights[r][c]) continue;
            seen[x * n + y] = 1;
            queue[tail++] = x * n + y;
        }
    }
    free(queue);
    return seen;
}

// O(m * n) time and space. Walk the water backwards: from each ocean's border, climb to
// neighbors that are not lower. A queue, not recursion: one corridor can be 20,000 cells long.
int** pacificAtlantic(int** heights, int heightsSize, int* heightsColSize, int* returnSize, int** returnColumnSizes) {
    int m = heightsSize, n = heightsColSize[0];
    int* pacific = malloc(sizeof(int) * (m + n));
    int* atlantic = malloc(sizeof(int) * (m + n));
    for (int c = 0; c < n; c++) {
        pacific[c] = c;
        atlantic[c] = (m - 1) * n + c;
    }
    for (int r = 0; r < m; r++) {
        pacific[n + r] = r * n;
        atlantic[n + r] = r * n + n - 1;
    }
    char* a = climb(heights, m, n, pacific, m + n);
    char* b = climb(heights, m, n, atlantic, m + n);
    int count = 0;
    for (int i = 0; i < m * n; i++) count += a[i] && b[i];
    int** out = malloc(sizeof(int*) * count);
    *returnColumnSizes = malloc(sizeof(int) * count);
    // A row-major scan yields the cells already sorted by row, then column.
    int k = 0;
    for (int i = 0; i < m * n; i++) {
        if (!(a[i] && b[i])) continue;
        out[k] = malloc(sizeof(int) * 2);
        out[k][0] = i / n;
        out[k][1] = i % n;
        (*returnColumnSizes)[k++] = 2;
    }
    free(pacific);
    free(atlantic);
    free(a);
    free(b);
    *returnSize = count;
    return out;
}

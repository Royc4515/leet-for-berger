// O(n^2 log n) - Dijkstra with "max" instead of "plus": grow the reached region from the top-left
// corner, always through its lowest border cell. The highest elevation taken so far is the
// earliest time the newest cell can be reached. C has no priority queue, so a small array-backed
// min-heap is written out here; elevations are distinct, so it holds elevations alone.
static void heapPush(int* h, int* size, int v) {
    int i = (*size)++;
    while (i > 0 && h[(i - 1) / 2] > v) {
        h[i] = h[(i - 1) / 2];
        i = (i - 1) / 2;
    }
    h[i] = v;
}

static int heapPop(int* h, int* size) {
    int top = h[0], last = h[--(*size)];
    int i = 0;
    for (;;) {
        int c = 2 * i + 1;
        if (c >= *size) break;
        if (c + 1 < *size && h[c + 1] < h[c]) c++;
        if (h[c] >= last) break;
        h[i] = h[c];
        i = c;
    }
    h[i] = last;
    return top;
}

int swimInWater(int** grid, int gridSize, int* gridColSize) {
    int n = gridSize, total = n * n;
    // An elevation names its cell: pos[v] is the flat index of the cell holding v.
    int* pos = malloc(sizeof(int) * total);
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) pos[grid[i][j]] = i * n + j;
    }
    char* seen = calloc(total, 1);
    // Each cell is pushed at most once, so total slots suffice.
    int* heap = malloc(sizeof(int) * total);
    int size = 0;
    seen[0] = 1;
    heapPush(heap, &size, grid[0][0]);
    const int di[4] = {-1, 1, 0, 0};
    const int dj[4] = {0, 0, -1, 1};
    int answer = 0;
    for (;;) {
        int v = heapPop(heap, &size);
        if (v > answer) answer = v;
        int at = pos[v];
        if (at == total - 1) break;
        int i = at / n, j = at % n;
        for (int d = 0; d < 4; d++) {
            int x = i + di[d], y = j + dj[d];
            // A cell is marked when pushed: its key is its own elevation, which never improves.
            if (x >= 0 && x < n && y >= 0 && y < n && !seen[x * n + y]) {
                seen[x * n + y] = 1;
                heapPush(heap, &size, grid[x][y]);
            }
        }
    }
    free(pos);
    free(seen);
    free(heap);
    return answer;
}
